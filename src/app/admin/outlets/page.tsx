"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import "./outlets.css";

type OutletsResponse = {
  success?: boolean;
  cities?: Array<{ city: string; total: number; active: number }>;
  totalOutlets?: number;
  totalActive?: number;
  error?: string;
};

type Company = { id: string; name: string; isActive: boolean };

export default function AdminOutletsPage() {
  const [cities, setCities] = useState<Array<{ city: string; total: number; active: number }>>([]);
  const [totalOutlets, setTotalOutlets] = useState(0);
  const [totalActive, setTotalActive] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companiesLoaded, setCompaniesLoaded] = useState(false);
  const [loadingCompanies, setLoadingCompanies] = useState(false);
  const [companyLoadError, setCompanyLoadError] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [newOutlet, setNewOutlet] = useState({ companyId: "", name: "", city: "", address: "", phone: "" });

  useEffect(() => {
    async function loadOutlets() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch("/api/admin/outlets?summary=1", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });

        const data: OutletsResponse = await response.json();

        if (!response.ok) {
          setError(
            data.error || "Unable to load outlets."
          );
          return;
        }

        setCities(data.cities || []);
        setTotalOutlets(data.totalOutlets || 0);
        setTotalActive(data.totalActive || 0);
      } catch (error) {
        console.error(
          "Load admin outlets error:",
          error
        );

        setError("Unable to load outlets.");
      } finally {
        setLoading(false);
      }
    }

    loadOutlets();
  }, []);

  async function toggleCreateForm() {
    if (showCreateForm) {
      setShowCreateForm(false);
      return;
    }
    setShowCreateForm(true);
    if (companiesLoaded || loadingCompanies) return;
    setLoadingCompanies(true);
    setCompanyLoadError("");
    try {
      const response = await fetch("/api/admin/companies", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load businesses.");
      setCompanies(data.companies || []);
      setCompaniesLoaded(true);
    } catch (cause) {
      setCompanyLoadError(cause instanceof Error ? cause.message : "Unable to load businesses.");
    } finally {
      setLoadingCompanies(false);
    }
  }

  async function createOutlet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreating(true);
    setCreateError("");
    try {
      const response = await fetch("/api/admin/outlets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newOutlet),
      });
      const data = await response.json();
      if (!response.ok) {
        setCreateError(data.error || "Unable to create outlet.");
        return;
      }
      const city = data.outlet.city?.trim() || "City not set";
      setCities((current) => {
        const exists = current.some((entry) => entry.city === city);
        const next = exists
          ? current.map((entry) => entry.city === city ? { ...entry, total: entry.total + 1, active: entry.active + 1 } : entry)
          : [...current, { city, total: 1, active: 1 }];
        return next.sort((a, b) => a.city.localeCompare(b.city));
      });
      setTotalOutlets((count) => count + 1);
      setTotalActive((count) => count + 1);
      setNewOutlet({ companyId: "", name: "", city: "", address: "", phone: "" });
      setShowCreateForm(false);
    } catch {
      setCreateError("Unable to create outlet. Please try again.");
    } finally {
      setCreating(false);
    }
  }

  if (loading) {
    return (
      <main className="outlets-page">
        <div className="outlets-container">
          <section className="outlets-hero">
            <div className="outlets-back-placeholder">
              Loading
            </div>

            <div className="outlets-hero-content">
              <span className="outlets-eyebrow">
                SUPER ADMIN
              </span>

              <h1>Outlets</h1>

              <p>
                Loading your outlet locations...
              </p>
            </div>
          </section>

          <div className="outlets-loading-grid">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="outlet-skeleton"
              >
                <div />
                <div />
                <div />
              </div>
            ))}
          </div>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="outlets-page">
        <div className="outlets-container">
          <Link
            href="/admin"
            className="outlets-back"
          >
            ← Back to Admin
          </Link>

          <section className="outlets-error">
            <div className="outlets-error-icon">
              !
            </div>

            <div>
              <h2>
                Unable to load outlets
              </h2>

              <p>{error}</p>
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="outlets-page">
      <div className="outlets-container">
        <section className="outlets-hero">
          <Link
            href="/admin"
            className="outlets-back hero-back"
          >
            ← Back to Admin
          </Link>

          <div className="outlets-hero-content">
            <span className="outlets-eyebrow">
              SUPER ADMIN
            </span>

            <h1>
              Outlet Locations
            </h1>

            <p>
              Manage and view all outlets grouped
              by their city.
            </p>
          </div>

          <div className="outlets-summary">
            <div>
              <strong>{cities.length}</strong>
              <span>Cities</span>
            </div>

            <div>
              <strong>{totalOutlets}</strong>
              <span>Outlets</span>
            </div>

            <div>
              <strong>{totalActive}</strong>
              <span>Active</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void toggleCreateForm()}
            className="rounded-xl bg-white px-5 py-3 text-sm font-extrabold text-orange-700 shadow transition hover:bg-orange-50"
          >
            {showCreateForm ? "Close" : "+ Add Outlet"}
          </button>
        </section>

        {showCreateForm && (
          <form onSubmit={createOutlet} className="mb-8 grid gap-4 rounded-2xl border border-orange-200 bg-white p-5 shadow-sm sm:grid-cols-2">
            <h2 className="text-lg font-extrabold text-slate-900 sm:col-span-2">Create outlet as Super Admin</h2>
            {loadingCompanies && <p className="text-sm text-gray-500 sm:col-span-2">Loading businesses…</p>}
            {companyLoadError && <p role="alert" className="text-sm font-semibold text-red-700 sm:col-span-2">{companyLoadError}</p>}
            <select required value={newOutlet.companyId} onChange={(event) => setNewOutlet((current) => ({ ...current, companyId: event.target.value }))} className="rounded-xl border border-slate-200 px-4 py-3 sm:col-span-2">
              <option value="">Choose business</option>
              {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
            </select>
            <input required value={newOutlet.name} onChange={(event) => setNewOutlet((current) => ({ ...current, name: event.target.value }))} placeholder="Outlet name" className="rounded-xl border border-slate-200 px-4 py-3" />
            <input value={newOutlet.phone} onChange={(event) => setNewOutlet((current) => ({ ...current, phone: event.target.value }))} placeholder="Phone (optional)" className="rounded-xl border border-slate-200 px-4 py-3" />
            <input value={newOutlet.city} onChange={(event) => setNewOutlet((current) => ({ ...current, city: event.target.value }))} placeholder="City (optional; Business Admin can update)" maxLength={100} className="rounded-xl border border-slate-200 px-4 py-3" />
            <input value={newOutlet.address} onChange={(event) => setNewOutlet((current) => ({ ...current, address: event.target.value }))} placeholder="Address (optional)" className="rounded-xl border border-slate-200 px-4 py-3 sm:col-span-2" />
            {createError && <p className="text-sm font-semibold text-red-600 sm:col-span-2">{createError}</p>}
            <button disabled={creating || companies.length === 0} className="rounded-xl bg-orange-600 px-5 py-3 font-bold text-white disabled:opacity-50 sm:col-span-2">
              {creating ? "Creating…" : "Create Outlet"}
            </button>
          </form>
        )}

        <section className="cities-section">
          <div className="cities-heading">
            <div>
              <span className="section-eyebrow">
                LOCATIONS
              </span>

              <h2>
                Select a city
              </h2>
            </div>

            <span className="city-count">
              {cities.length}{" "}
              {cities.length === 1
                ? "City"
                : "Cities"}
            </span>
          </div>

          {cities.length === 0 ? (
            <div className="no-outlets">
              <div className="no-outlets-icon">
                📍
              </div>

              <h2>
                No outlets found
              </h2>

              <p>
                There are currently no outlets
                available.
              </p>
            </div>
          ) : (
            <div className="cities-grid">
              {cities.map((entry) => (
                    <Link
                      key={entry.city}
                      href={`/admin/outlets/${encodeURIComponent(
                        entry.city.toLowerCase()
                      )}`}
                      className="city-card"
                    >
                      <div className="city-card-top">
                        <div className="city-icon">
                          📍
                        </div>

                        <span className="city-arrow">
                          →
                        </span>
                      </div>

                      <div className="city-info">
                        <h3>{entry.city}</h3>

                        <p>
                          {entry.total}{" "}
                          {entry.total === 1
                            ? "Outlet"
                            : "Outlets"}
                        </p>
                      </div>

                      <div className="city-card-bottom">
                        <span>
                          {entry.active} active
                        </span>

                        <span className="view-city">
                          View outlets →
                        </span>
                      </div>
                    </Link>
              ))}
            </div>
          )}
        </section>

        <footer className="outlets-footer">
          Qtoo · Super Admin
        </footer>
      </div>
    </main>
  );
}
