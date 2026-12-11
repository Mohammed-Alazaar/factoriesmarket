"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Labels = { searchIn: string; products: string; suppliers: string; buyingRequests: string; placeholder: string; search: string };

export default function SearchBar({ base, labels, initial = "" }: { base: string; labels: Labels; initial?: string }) {
  const router = useRouter();
  const [where, setWhere] = useState("products");
  const [q, setQ] = useState(initial);
  return (
    <form
      className="search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const query = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
        router.push(`${base}/${where}${query}`);
      }}
    >
      <label style={{ display: "flex" }}>
        <span className="sr">{labels.searchIn}</span>
        <select value={where} onChange={(e) => setWhere(e.target.value)}>
          <option value="products">{labels.products}</option>
          <option value="suppliers">{labels.suppliers}</option>
          <option value="buying-requests">{labels.buyingRequests}</option>
        </select>
      </label>
      <label style={{ flex: 1, display: "flex" }}>
        <span className="sr">{labels.placeholder}</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={labels.placeholder} />
      </label>
      <button type="submit">{labels.search}</button>
    </form>
  );
}
