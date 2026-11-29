"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

type OutletUser = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: string;
  isActive: boolean;
};

type Outlet = {
  id: string;
  name: string;
  city?: string | null;
  locality?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  isActive?: boolean;

  company?: {
    id: string;
    name: string;
  } | null;

  users?: OutletUser[];

  _count?: {
    orders: number;
    users: number;
    payoutRequests?: number;
  };
};

export default function AdminCityOutletsPage() {
  const params = useParams();

  const cityParam =
    typeof params.city === "string"
      ? params.city
      : "";

  const cityName = useMemo(() => {
    return decodeURIComponent(cityParam);
  }, [cityParam]);

  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedLocality, setSelectedLocality] = useState("");
  const [outletActionId, setOutletActionId] = useState("");

  useEffect(() => {
    async function loadOutlets() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(
          `/api/admin/outlets?city=${encodeURIComponent(cityParam)}&limit=40`,
          {
            method: "GET",
            credentials: "include",
            cache: "no-store",
          }
        );

        const data: any =
          await response.json();

        if (!response.ok) {
          setError(
            data.error ||
              "Unable to load outlets."
          );
          return;
        }

        const cityOutlets: Outlet[] = data.outlets || [];
        setOutlets(cityOutlets);
        setNextCursor(typeof data.nextCursor === "string" ? data.nextCursor : null);
        setTotalCount(typeof data.totalCount === "number" ? data.totalCount : cityOutlets.length);
        setSelectedLocality("");
      } catch (error) {
        console.error(
          "Load city outlets error:",
          error
        );

        setError(
          "Unable to load outlets."
        );
      } finally {
        setLoading(false);
      }
    }

    if (cityParam) {
      loadOutlets();
    }
  }, [cityParam]);

  async function loadMoreOutlets() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const response = await fetch(`/api/admin/outlets?city=${encodeURIComponent(cityParam)}&limit=40&cursor=${encodeURIComponent(nextCursor)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Unable to load more outlets.");
        return;
      }
      setOutlets((current) => [...current, ...(data.outlets || [])]);
      setNextCursor(typeof data.nextCursor === "string" ? data.nextCursor : null);
    } catch {
      setError("Unable to load more outlets.");
    } finally {
      setLoadingMore(false);
    }
  }

  const localities = useMemo(
    () => Array.from(new Set(outlets.map((outlet) => outlet.locality?.trim()).filter((locality): locality is string => Boolean(locality)))).sort((a, b) => a.localeCompare(b)),
    [outlets]
  );
  const visibleOutlets = selectedLocality
    ? selectedLocality === "__unset"
      ? outlets.filter((outlet) => !outlet.locality?.trim())
      : outlets.filter((outlet) => outlet.locality?.trim() === selectedLocality)
    : outlets;

  async function toggleOutlet(outlet: Outlet) {
    try {
      setOutletActionId(outlet.id);
      const response = await fetch("/api/admin/outlets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ outletId: outlet.id, isActive: !outlet.isActive }),
      });
      const data = await response.json();
      if (!response.ok) {
        alert(data.error || "Unable to update outlet status.");
        return;
      }
      setOutlets((current) => current.map((item) =>
        item.id === outlet.id ? { ...item, isActive: data.isActive } : item
      ));
    } catch (actionError) {
      console.error("Update outlet status error:", actionError);
      alert("Something went wrong while updating the outlet.");
    } finally {
      setOutletActionId("");
    }
  }

  async function deleteOutlet(outlet: Outlet) {
    const confirmed = window.confirm(
      `Deactivate "${outlet.name}"? Its order, payment and settlement history will be kept.`
    );
    if (!confirmed) return;

    try {
      setOutletActionId(outlet.id);
      const response = await fetch("/api/admin/outlets", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ outletId: outlet.id }),
      });
      const data = await response.json();
      if (!response.ok) {
        alert(data.error || "Unable to delete outlet.");
        return;
      }
      setOutlets((current) => current.map((item) => item.id === outlet.id ? { ...item, isActive: false } : item));
    } catch (actionError) {
      console.error("Delete outlet error:", actionError);
      alert("Something went wrong while deleting the outlet.");
    } finally {
      setOutletActionId("");
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50 p-6">
        <div className="mx-auto max-w-6xl">

          <Link
            href="/admin/outlets"
            className="text-sm font-semibold text-gray-600 hover:text-black"
          >
            ← Back to Cities
          </Link>

          <h1 className="mt-6 text-3xl font-bold">
            {cityName} Outlets
          </h1>

          <p className="mt-3 text-gray-600">
            Loading outlets...
          </p>

        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-gray-50 p-6">
        <div className="mx-auto max-w-6xl">

          <Link
            href="/admin/outlets"
            className="text-sm font-semibold text-gray-600 hover:text-black"
          >
            ← Back to Cities
          </Link>

          <h1 className="mt-6 text-3xl font-bold">
            {cityName} Outlets
          </h1>

          <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-700">
            {error}
          </div>

        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 p-6">
      <div className="mx-auto max-w-6xl">

        {/* HEADER */}

        <div className="mb-8">

          <Link
            href="/admin/outlets"
            className="text-sm font-semibold text-gray-600 hover:text-black"
          >
            ← Back to Cities
          </Link>

          <div className="mt-5 flex flex-wrap items-end justify-between gap-4">

            <div>

              <p className="text-sm font-semibold uppercase tracking-wide text-gray-500">
                Outlet Management
              </p>

              <h1 className="mt-1 text-3xl font-bold capitalize text-black">
                {cityName} Outlets
              </h1>

              <p className="mt-2 text-gray-600">
                {visibleOutlets.length}{selectedLocality ? " shown" : ` of ${totalCount}`} {visibleOutlets.length === 1
                  ? "outlet"
                  : "outlets"}{" "}
                {selectedLocality && selectedLocality !== "__unset" ? `in ${selectedLocality}, ` : "in "}{cityName}.
              </p>

            </div>

            <Link
              href="/admin/outlets"
              className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-gray-100"
            >
              All Cities
            </Link>

          </div>

          {localities.length > 0 && (
            <label className="mt-5 block max-w-sm text-sm font-bold text-gray-700">
              Filter by locality
              <select value={selectedLocality} onChange={(event) => setSelectedLocality(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-gray-200 bg-white px-3">
                <option value="">All localities</option>
                {localities.map((locality) => <option key={locality} value={locality}>{locality}</option>)}
                {outlets.some((outlet) => !outlet.locality?.trim()) && <option value="__unset">Locality not set</option>}
              </select>
            </label>
          )}

        </div>

        {/* NO OUTLETS */}

        {visibleOutlets.length === 0 ? (
          <div className="rounded-2xl border bg-white p-8 text-center shadow-sm">

            <h2 className="text-xl font-semibold">
              No outlets found
            </h2>

            <p className="mt-2 text-gray-500">
              There are no outlets listed for this city.
            </p>

          </div>
        ) : (

          /* OUTLET CARDS */

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">

            {visibleOutlets.map((outlet) => {

              const adminUser =
                outlet.users?.find(
                  (item) =>
                    item.role ===
                    "BUSINESS_ADMIN"
                );

              return (
                <div
                  key={outlet.id}
                  className="min-w-0 rounded-2xl border bg-white p-5 shadow-sm"
                >

                  {/* OUTLET NAME */}

                  <div className="flex items-start justify-between gap-3">

                    <div>

                      <h2 className="break-words text-lg font-bold text-black">
                        {outlet.name}
                      </h2>

                      <p className="mt-1 text-xs text-gray-400 break-all">
                        ID: {outlet.id}
                      </p>

                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        outlet.isActive
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {outlet.isActive
                        ? "Active"
                        : "Inactive"}
                    </span>

                  </div>

                  {/* LOCATION */}

                  <div className="mt-4 rounded-xl bg-gray-50 p-3">

                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Location
                    </p>

                    <p className="mt-1 break-words text-sm text-gray-800">
                      📍{" "}
                      {outlet.address ||
                        "Address not available"}
                    </p>
                    <p className="mt-2 text-sm font-semibold text-gray-700">
                      {outlet.city || "City not set"} · {outlet.locality || "Locality not set"}
                    </p>

                    {outlet.latitude != null &&
                      outlet.longitude != null && (
                        <p className="mt-2 text-xs text-gray-500">
                          {outlet.latitude},{" "}
                          {outlet.longitude}
                        </p>
                      )}

                  </div>

                  {/* COMPANY */}

                  <div className="mt-4">

                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Business
                    </p>

                    <p className="mt-1 text-sm font-semibold text-gray-800">
                      {outlet.company?.name ||
                        "Not assigned"}
                    </p>

                  </div>

                  {/* ADMIN */}

                  <div className="mt-4 border-t pt-4">

                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Business Admin
                    </p>

                    {adminUser ? (
                      <div className="mt-2">

                        <p className="text-sm font-semibold">
                          {adminUser.name}
                        </p>

                        <p className="mt-1 break-all text-xs text-gray-500">
                          {adminUser.email}
                        </p>

                        {adminUser.phone && (
                          <p className="mt-1 text-xs text-gray-500">
                            {adminUser.phone}
                          </p>
                        )}

                      </div>
                    ) : (
                      <p className="mt-2 text-sm text-gray-500">
                        No Business Admin assigned.
                      </p>
                    )}

                  </div>

                  {/* COUNTS */}

                  <div className="mt-4 grid grid-cols-2 gap-2">

                    <div className="rounded-xl bg-gray-50 p-3">
                      <p className="text-xs text-gray-500">
                        Orders
                      </p>

                      <p className="mt-1 text-lg font-bold">
                        {outlet._count?.orders ??
                          0}
                      </p>
                    </div>

                    <div className="rounded-xl bg-gray-50 p-3">
                      <p className="text-xs text-gray-500">
                        Users
                      </p>

                      <p className="mt-1 text-lg font-bold">
                        {outlet._count?.users ??
                          outlet.users?.length ??
                          0}
                      </p>
                    </div>

                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2 border-t pt-4">
                    <button
                      type="button"
                      onClick={() => toggleOutlet(outlet)}
                      disabled={outletActionId === outlet.id}
                      className={`rounded-xl px-3 py-2 text-sm font-bold disabled:opacity-60 ${outlet.isActive ? "border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100" : "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"}`}
                    >
                      {outletActionId === outlet.id ? "Working..." : outlet.isActive ? "Deactivate" : "Activate"}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteOutlet(outlet)}
                      disabled={outletActionId === outlet.id}
                      className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-bold text-gray-700 hover:bg-gray-100 disabled:opacity-60"
                    >
                      Deactivate outlet
                    </button>
                  </div>

                </div>
              );
            })}

          </div>
        )}

        {nextCursor && !selectedLocality && (
          <div className="mt-7 flex justify-center">
            <button type="button" onClick={() => void loadMoreOutlets()} disabled={loadingMore} className="rounded-xl border border-gray-300 bg-white px-5 py-3 text-sm font-bold text-gray-800 disabled:opacity-60">
              {loadingMore ? "Loading…" : "Load more outlets"}
            </button>
          </div>
        )}

      </div>
    </main>
  );
}
