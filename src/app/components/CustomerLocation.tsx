"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const CustomerOutletsMap = dynamic(() => import("./CustomerOutletsMap"), { ssr: false });

type OutletResult = {
  outletId: string;
  outletName: string;
  companyId: string;
  companyName: string;
  menuBannerUpdatedAt: string | null;
  isOpen: boolean;
  deliveryEnabled: boolean;
  canDeliver: boolean;
  foodType: "VEG" | "NON_VEG" | "BOTH";
  averageRating: number | null;
  ratingCount: number;
  matchedFoodNames: string[];
  address: string | null;
  city: string | null;
  locality: string | null;
  latitude: number | null;
  longitude: number | null;
  distanceKm: number | null;
};

type SortBy = "NEAREST" | "TOP_RATED" | "MOST_REVIEWED";
type LocationStatus = "locating" | "ready" | "unavailable";

export default function CustomerLocation() {
  const [searchText, setSearchText] = useState("");
  const [outlets, setOutlets] = useState<OutletResult[]>([]);
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [locationStatus, setLocationStatus] = useState<LocationStatus>("locating");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sortBy, setSortBy] = useState<SortBy>("NEAREST");
  const [foodFilter, setFoodFilter] = useState<"ANY" | "VEG" | "NON_VEG">("ANY");
  const [ratingFilter, setRatingFilter] = useState(false);
  const [deliveryFilter, setDeliveryFilter] = useState(false);
  const [openNowFilter, setOpenNowFilter] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [mapOutlets, setMapOutlets] = useState<OutletResult[]>([]);
  const [mapLoading, setMapLoading] = useState(false);
  const requestId = useRef(0);

  useEffect(() => {
    const query = searchText.trim();
    if (!query && locationStatus === "locating") return;
    const id = ++requestId.current;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams(query ? { search: query } : {});
        if (latitude !== null && longitude !== null) {
          params.set("latitude", String(latitude));
          params.set("longitude", String(longitude));
        } else if (!query) {
          params.set("directory", "1");
        }
        const response = await fetch(`/api/customers/nearby-businesses?${params.toString()}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Search could not be loaded.");
        if (id === requestId.current) setOutlets(data.businesses || []);
      } catch (cause) {
        if (id === requestId.current) {
          setOutlets([]);
          setError(cause instanceof Error ? cause.message : "Search could not be loaded.");
        }
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    }, query ? 300 : 0);
    return () => window.clearTimeout(timer);
  }, [searchText, latitude, longitude, locationStatus]);

  useEffect(() => {
    if (!navigator.geolocation) {
      setLocationStatus("unavailable");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLatitude(coords.latitude);
        setLongitude(coords.longitude);
        setLocationStatus("ready");
      },
      () => setLocationStatus("unavailable"),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  }, []);

  function locateCustomer() {
    if (!navigator.geolocation) {
      setLocationStatus("unavailable");
      return;
    }
    setLocationStatus("locating");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLatitude(coords.latitude);
        setLongitude(coords.longitude);
        setLocationStatus("ready");
      },
      () => setLocationStatus("unavailable"),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 }
    );
  }

  // If a query matches menu items, show only outlets carrying those items.
  // Otherwise the same query searches outlet names and their locations.
  const hasFoodMatches = searchText.trim().length > 0 && outlets.some((outlet) => outlet.matchedFoodNames.length > 0);
  const visibleOutlets = outlets
    .filter((outlet) => !hasFoodMatches || outlet.matchedFoodNames.length > 0)
    .filter((outlet) => foodFilter === "ANY" || (foodFilter === "VEG" ? outlet.foodType !== "NON_VEG" : outlet.foodType !== "VEG"))
    .filter((outlet) => !ratingFilter || (outlet.averageRating !== null && outlet.averageRating >= 4))
    .filter((outlet) => !deliveryFilter || (outlet.deliveryEnabled && outlet.canDeliver))
    .filter((outlet) => !openNowFilter || outlet.isOpen)
    .slice()
    .sort((a, b) => {
      const byDistance = (a.distanceKm ?? Number.POSITIVE_INFINITY) - (b.distanceKm ?? Number.POSITIVE_INFINITY);
      const byRating = (b.averageRating ?? -1) - (a.averageRating ?? -1) || b.ratingCount - a.ratingCount;
      if (sortBy === "TOP_RATED") return byRating || byDistance || a.outletName.localeCompare(b.outletName);
      if (sortBy === "MOST_REVIEWED") return b.ratingCount - a.ratingCount || byRating || byDistance;
      return byDistance || byRating || a.outletName.localeCompare(b.outletName);
    });

  async function openMap() {
    if (mapOutlets.length) {
      setShowMap((open) => !open);
      return;
    }
    setMapLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ directory: "1" });
      if (latitude !== null && longitude !== null) {
        params.set("latitude", String(latitude));
        params.set("longitude", String(longitude));
      }
      const response = await fetch(`/api/customers/nearby-businesses?${params.toString()}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Map could not be loaded.");
      setMapOutlets(data.businesses || []);
      setShowMap(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Map could not be loaded.");
    } finally {
      setMapLoading(false);
    }
  }

  function outletCard(outlet: OutletResult) {
    const params = new URLSearchParams({ outletId: outlet.outletId, pickupOnly: "1", orderType: "SELF_RECEIVE" });
    if (latitude !== null && longitude !== null) {
      params.set("lat", String(latitude));
      params.set("lng", String(longitude));
    }
    return (
      <Link key={outlet.outletId} href={`/business/${outlet.companyId}?${params.toString()}`} className="group relative grid min-w-0 grid-cols-[104px_minmax(0,1fr)] gap-3 overflow-hidden rounded-2xl border border-orange-100 bg-white p-3 shadow-[0_5px_18px_rgba(67,34,10,0.06)] transition hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-lg sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-5 sm:rounded-3xl sm:p-4">
        <div className="relative min-h-[118px] overflow-hidden rounded-xl bg-gradient-to-br from-orange-100 via-amber-50 to-red-50 sm:min-h-[156px] sm:rounded-2xl">
          {outlet.menuBannerUpdatedAt ? <img src={`/api/business-menu-banner/${encodeURIComponent(outlet.companyId)}?v=${encodeURIComponent(outlet.menuBannerUpdatedAt)}`} alt={`${outlet.companyName} menu`} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" /> : <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-4xl">🍽️</span>}
          <span className={`absolute left-2 top-2 rounded-full px-2 py-1 text-[9px] font-extrabold shadow-sm ${outlet.isOpen ? "bg-emerald-600 text-white" : "bg-white/95 text-gray-600"}`}>{outlet.isOpen ? "OPEN" : "CLOSED"}</span>
        </div>
        <div className="flex min-w-0 flex-col py-0.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0"><h3 className="line-clamp-1 break-words text-sm font-black leading-5 text-gray-950 sm:text-lg sm:leading-6">{outlet.outletName}</h3>
          <p className="mt-0.5 line-clamp-1 text-[10px] font-semibold text-gray-500 sm:text-xs">{outlet.companyName.trim().toLowerCase() !== outlet.outletName.trim().toLowerCase() ? outlet.companyName : "Qtoo local outlet"}</p></div>
          <span className="shrink-0 rounded-lg bg-emerald-50 px-1.5 py-1 text-[10px] font-black text-emerald-800 sm:px-2 sm:text-xs">★ {outlet.averageRating === null ? "New" : outlet.averageRating.toFixed(1)}</span>
        </div>
        <p className="mt-2 line-clamp-1 text-[10px] font-bold text-gray-600 sm:text-xs">{[outlet.locality, outlet.city].filter(Boolean).join(", ") || outlet.address || "Local outlet"}</p>
        <p className="mt-1 text-[10px] font-extrabold text-orange-700 sm:text-xs">{outlet.distanceKm !== null ? `${outlet.distanceKm < 1 ? `${Math.round(outlet.distanceKm * 1000)} m` : `${outlet.distanceKm.toFixed(1)} km`} away` : "Location distance unavailable"}</p>
        <div className="mt-2 flex min-h-5 flex-wrap content-start gap-1 text-[9px] font-bold sm:min-h-6 sm:text-[10px]">
          {(outlet.foodType === "VEG" || outlet.foodType === "BOTH") && <span className="rounded-full bg-green-50 px-2 py-0.5 text-green-700">Veg</span>}
          {(outlet.foodType === "NON_VEG" || outlet.foodType === "BOTH") && <span className="rounded-full bg-red-50 px-2 py-0.5 text-red-700">Non-veg</span>}
          {outlet.deliveryEnabled && outlet.canDeliver && <span className="rounded-full bg-sky-50 px-2 py-0.5 text-sky-700">Delivers here</span>}
        </div>
        {outlet.matchedFoodNames.length > 0 && <p className="mt-1 line-clamp-1 text-[10px] font-extrabold text-orange-700">{outlet.matchedFoodNames.join(", ")}</p>}
        <span className="mt-auto inline-flex items-center gap-1 pt-2 text-xs font-extrabold text-orange-700 sm:text-sm">{hasFoodMatches ? "Open menu" : "View menu"}<span aria-hidden="true" className="transition group-hover:translate-x-1">→</span></span>
        </div>
      </Link>
    );
  }

  const activeFilterCount = [foodFilter !== "ANY", ratingFilter, deliveryFilter, openNowFilter].filter(Boolean).length;

  return (
    <section id="discover" className="mx-auto max-w-7xl scroll-mt-24 px-3 pb-6 pt-4 sm:px-6 sm:pt-7 lg:px-8">
      <div className="overflow-hidden rounded-[26px] border border-orange-100 bg-white shadow-[0_14px_42px_rgba(95,54,23,0.09)] sm:rounded-[32px]">
        <div className="bg-gradient-to-br from-[#fff8ed] via-white to-[#fff1e8] px-4 pb-4 pt-5 sm:px-7 sm:pb-6 sm:pt-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-orange-600">Qtoo near you</p>
              <h2 className="mt-1 text-xl font-black tracking-tight text-gray-950 sm:text-2xl">Find your next favourite</h2>
            </div>
            <button type="button" onClick={locateCustomer} className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-2xl border border-orange-200 bg-white px-3 py-2 text-left shadow-sm transition hover:border-orange-400 hover:bg-orange-50">
              <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-700">⌖</span>
              <span className="min-w-0"><span className="block text-[9px] font-black uppercase tracking-wider text-gray-400">Your location</span><span className="block truncate text-xs font-extrabold text-gray-800">{locationStatus === "locating" ? "Finding nearby places…" : latitude !== null ? (visibleOutlets.find((outlet) => outlet.locality || outlet.city)?.locality || visibleOutlets.find((outlet) => outlet.city)?.city || "Using current location") : "Choose current location"}</span></span>
              <span className="ml-1 text-orange-600">⌄</span>
            </button>
          </div>

          <label htmlFor="customer-discovery-search" className="sr-only">Search food, outlet or area</label>
          <div className="mt-4 flex min-h-[58px] items-center gap-3 rounded-2xl border-2 border-transparent bg-white px-4 shadow-[0_5px_20px_rgba(54,37,24,0.10)] transition focus-within:border-orange-400 focus-within:ring-4 focus-within:ring-orange-100 sm:mt-5">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-orange-600" fill="none" stroke="currentColor" strokeWidth="2.3"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg>
            <input id="customer-discovery-search" type="search" value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Dishes, restaurants or areas" maxLength={100} autoComplete="off" className="min-w-0 flex-1 bg-transparent py-3 text-sm font-semibold text-gray-900 outline-none placeholder:font-medium placeholder:text-gray-400 sm:text-base" />
            {searchText && <button type="button" aria-label="Clear search" onClick={() => setSearchText("")} className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-lg font-bold text-gray-500 hover:bg-orange-100">×</button>}
          </div>
          <p className="mt-2 px-1 text-[11px] font-medium text-gray-500 sm:text-xs">{searchText.trim() ? (hasFoodMatches ? "Matching dishes at outlets near you" : "Matching outlets and areas, sorted by distance") : "Search nearby outlets, popular dishes, city or locality"}</p>

          <div className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button type="button" onClick={() => { setFoodFilter("ANY"); setDeliveryFilter(false); setOpenNowFilter(false); setRatingFilter(false); }} className={`shrink-0 rounded-full border px-4 py-2 text-xs font-extrabold transition ${activeFilterCount === 0 ? "border-gray-950 bg-gray-950 text-white" : "border-gray-200 bg-white text-gray-700 hover:border-orange-300"}`}>All nearby</button>
            <button type="button" onClick={() => setOpenNowFilter((value) => !value)} className={`shrink-0 rounded-full border px-4 py-2 text-xs font-extrabold transition ${openNowFilter ? "border-orange-600 bg-orange-600 text-white" : "border-gray-200 bg-white text-gray-700 hover:border-orange-300"}`}>Open now</button>
            <button type="button" disabled={latitude === null || longitude === null} onClick={() => setDeliveryFilter((value) => !value)} className={`shrink-0 rounded-full border px-4 py-2 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-45 ${deliveryFilter ? "border-sky-700 bg-sky-700 text-white" : "border-gray-200 bg-white text-gray-700 hover:border-sky-300"}`}>Delivery</button>
            <button type="button" onClick={() => setFoodFilter((value) => value === "VEG" ? "ANY" : "VEG")} className={`shrink-0 rounded-full border px-4 py-2 text-xs font-extrabold transition ${foodFilter === "VEG" ? "border-emerald-700 bg-emerald-700 text-white" : "border-gray-200 bg-white text-gray-700 hover:border-emerald-300"}`}>Veg</button>
            <button type="button" onClick={() => setRatingFilter((value) => !value)} className={`shrink-0 rounded-full border px-4 py-2 text-xs font-extrabold transition ${ratingFilter ? "border-amber-500 bg-amber-500 text-white" : "border-gray-200 bg-white text-gray-700 hover:border-amber-300"}`}>★ 4.0+</button>
            <button type="button" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen} className={`shrink-0 rounded-full border px-4 py-2 text-xs font-extrabold transition ${filtersOpen || activeFilterCount ? "border-orange-300 bg-orange-50 text-orange-800" : "border-gray-200 bg-white text-gray-700 hover:border-orange-300"}`}>More filters{activeFilterCount > 0 ? ` · ${activeFilterCount}` : ""}</button>
          </div>
        </div>

        {filtersOpen && <div className="grid gap-4 border-t border-orange-100 bg-white px-4 py-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end sm:px-7">
          <label className="text-[11px] font-extrabold uppercase tracking-wider text-gray-500">Food type<select aria-label="Filter by food type" value={foodFilter} onChange={(event) => setFoodFilter(event.target.value as typeof foodFilter)} className="mt-1.5 min-h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm font-bold normal-case tracking-normal text-gray-800"><option value="ANY">All food</option><option value="VEG">Veg options</option><option value="NON_VEG">Non-veg options</option></select></label>
          <label className="text-[11px] font-extrabold uppercase tracking-wider text-gray-500">Sort nearby outlets<select id="customer-sort" aria-label="Sort outlets" value={sortBy} onChange={(event) => setSortBy(event.target.value as SortBy)} className="mt-1.5 min-h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm font-bold normal-case tracking-normal text-gray-800"><option value="NEAREST">Nearest first</option><option value="TOP_RATED">Top rated</option><option value="MOST_REVIEWED">Most reviewed</option></select></label>
          <button type="button" onClick={() => { setFoodFilter("ANY"); setRatingFilter(false); setDeliveryFilter(false); setOpenNowFilter(false); setSortBy("NEAREST"); }} className="min-h-11 rounded-xl px-3 text-sm font-bold text-orange-700 hover:bg-orange-50">Reset filters</button>
        </div>}

        <div className="border-t border-gray-100 px-4 py-4 sm:px-7 sm:py-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h3 className="text-base font-black text-gray-950 sm:text-lg">{searchText.trim() ? "Search results" : "Outlets around you"}</h3><p className="mt-0.5 text-[11px] font-medium text-gray-500">{loading ? "Updating nearby results…" : `${visibleOutlets.length} ${visibleOutlets.length === 1 ? "outlet" : "outlets"} · nearest first`}</p></div>
            <div className="flex items-center gap-2">
              <label className="sr-only" htmlFor="customer-sort-mobile">Sort outlets</label>
              <select id="customer-sort-mobile" aria-label="Sort outlets" value={sortBy} onChange={(event) => setSortBy(event.target.value as SortBy)} className="min-h-10 rounded-xl border border-gray-200 bg-white px-3 text-xs font-bold text-gray-700 outline-none focus:border-orange-400"><option value="NEAREST">Nearest</option><option value="TOP_RATED">Top rated</option><option value="MOST_REVIEWED">Most reviewed</option></select>
              <button type="button" onClick={() => void openMap()} disabled={mapLoading} className="min-h-10 rounded-xl border border-orange-200 bg-orange-50 px-3 text-xs font-bold text-orange-800 transition hover:bg-orange-100 disabled:opacity-60">{mapLoading ? "Loading…" : showMap ? "Hide map" : "Map"}</button>
            </div>
          </div>
          {showMap && <CustomerOutletsMap outlets={mapOutlets} />}
          {error && <p role="status" className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
          {loading && visibleOutlets.length === 0 && <div className="mt-4 grid gap-3"><div className="h-32 animate-pulse rounded-2xl bg-orange-50"/><div className="h-32 animate-pulse rounded-2xl bg-orange-50"/></div>}
          {!loading && !error && visibleOutlets.length === 0 && <div className="mt-4 rounded-2xl border border-dashed border-orange-200 bg-orange-50/60 px-5 py-8 text-center"><span className="text-3xl" aria-hidden="true">🍽️</span><p className="mt-2 text-sm font-extrabold text-gray-900">{searchText.trim() ? "No matching food or outlets found" : "No outlets found nearby yet"}</p><p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-gray-500">{latitude === null ? "Turn on location to see the closest outlets, or search by a city or locality." : "Try a different search or widen your area to find more local favourites."}</p>{latitude === null && <button type="button" onClick={locateCustomer} className="mt-4 min-h-10 rounded-xl bg-orange-600 px-4 text-xs font-extrabold text-white shadow-sm hover:bg-orange-700">{locationStatus === "locating" ? "Finding location…" : "Use my location"}</button>}</div>}
          {visibleOutlets.length > 0 && <div className="mt-4 grid grid-cols-1 gap-3 sm:mt-5 sm:gap-4 lg:grid-cols-2">{visibleOutlets.map(outletCard)}</div>}
          <p className="mt-4 rounded-xl bg-[#fff9f2] px-3 py-2.5 text-center text-[10px] font-semibold leading-4 text-gray-500 sm:text-xs">Choose Self Receive or Dine In at checkout. Each result shows its own outlet location and distance.</p>
        </div>
      </div>
    </section>
  );
}
