import directory from "@/lib/store-directory.json";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMAP_URL = "https://emap.pcsc.com.tw/EMapSDK.aspx";
const CITIES = [
  ["01", "台北市"], ["02", "基隆市"], ["03", "新北市"], ["04", "桃園市"],
  ["05", "新竹市"], ["06", "新竹縣"], ["07", "苗栗縣"], ["08", "台中市"],
  ["10", "彰化縣"], ["11", "南投縣"], ["12", "雲林縣"], ["13", "嘉義市"],
  ["14", "嘉義縣"], ["15", "台南市"], ["17", "高雄市"], ["19", "屏東縣"],
  ["20", "宜蘭縣"], ["21", "花蓮縣"], ["22", "台東縣"], ["23", "澎湖縣"],
  ["24", "連江縣"], ["25", "金門縣"],
] as const;

type Store = { id: string; name: string; address: string; latitude: number | null; longitude: number | null };

function decodeXmlEntities(value: string) {
  return value
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'");
}

function tags(xml: string, tagName: string) {
  const matches = [...xml.matchAll(new RegExp(`<${tagName}>([\\s\\S]*?)<\\/${tagName}>`, "g"))];
  return matches.map((match) => decodeXmlEntities(match[1].trim()));
}

function blocks(xml: string, tagName: string) {
  return [...xml.matchAll(new RegExp(`<${tagName}>([\\s\\S]*?)<\\/${tagName}>`, "g"))].map((match) => match[1]);
}

function parseStores(xml: string): Store[] {
  return blocks(xml, "GeoPosition").map((block) => {
    const first = (name: string) => tags(`<root>${block}</root>`, name)[0] ?? "";
    const y = Number(first("Y"));
    const x = Number(first("X"));
    return {
      id: String(first("POIID")).trim(),
      name: first("POIName").trim(),
      address: first("Address").trim(),
      latitude: Number.isFinite(y) && y !== 0 ? y / 1_000_000 : null,
      longitude: Number.isFinite(x) && x !== 0 ? x / 1_000_000 : null,
    };
  }).filter((store) => store.id && store.address);
}

async function emap(form: Record<string, string>) {
  const body = new URLSearchParams(form);
  const response = await fetch(EMAP_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      Referer: "https://emap.pcsc.com.tw/",
    },
    body,
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`PCSC lookup returned ${response.status}`);
  return response.text();
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode") ?? "";

  try {
    if (mode === "cities") {
      return NextResponse.json({ cities: CITIES.map(([id, name]) => ({ id, name })) });
    }

    if (mode === "towns") {
      const cityId = searchParams.get("cityId") ?? "";
      if (!CITIES.some(([id]) => id === cityId)) return NextResponse.json({ towns: [] });
      const xml = await emap({ commandid: "GetTown", cityid: cityId, leftMenuChecked: "" });
      const towns = blocks(xml, "GeoPosition")
        .map((block) => tags(`<root>${block}</root>`, "TownName")[0]?.trim())
        .filter((name): name is string => Boolean(name));
      return NextResponse.json({ towns: [...new Set(towns)] });
    }

    if (mode === "roads") {
      const city = (searchParams.get("city") ?? "").trim();
      const town = (searchParams.get("town") ?? "").trim();
      if (!city || !town) return NextResponse.json({ roads: [] });
      const xml = await emap({ commandid: "SearchRoad", city, town, ID: "", StoreName: "", SpecialStore_Kind: "", leftMenuChecked: "" });
      const roads = blocks(xml, "RoadName").map((block) => {
        const root = `<root>${block}</root>`;
        return (tags(root, "rd_name_1")[0] ?? "") + (tags(root, "section_1")[0] ?? "");
      }).filter(Boolean);
      return NextResponse.json({ roads: [...new Set(roads)] });
    }

    if (mode === "id") {
      const id = (searchParams.get("q") ?? "").trim();
      if (!/^\d{3,6}$/.test(id)) return NextResponse.json({ stores: [] });

      if (id.length === 6) {
        // PCSC accepts only literal six-digit IDs, including any leading zeros.
        const xml = await emap({ commandid: "SearchStore", ID: id, StoreName: "", leftMenuChecked: "" });
        if (!xml.includes("</iMapSDKOutput>")) throw new Error("Invalid store response");
        return NextResponse.json({ stores: parseStores(xml).filter(store => store.id === id) });
      }

      const matches = directory.filter(store => store.id.includes(id));
      matches.sort((a, b) => Number(b.id.startsWith(id)) - Number(a.id.startsWith(id)));
      return NextResponse.json({ stores: matches });
    }

    if (mode === "name") {
      const name = (searchParams.get("q") ?? "").trim();
      if (name.length < 1) return NextResponse.json({ stores: [] });
      const xml = await emap({ commandid: "SearchStore", StoreName: name, ID: "", leftMenuChecked: "" });
      const stores = parseStores(xml);
      const matches = stores.filter((store) => store.name.includes(name)).slice(0, 20);
      return NextResponse.json({ stores: matches });
    }

    if (mode === "area") {
      const city = (searchParams.get("city") ?? "").trim();
      const town = (searchParams.get("town") ?? "").trim();
      const road = (searchParams.get("road") ?? "").trim();
      if (!city || !town) return NextResponse.json({ stores: [] });
      const xml = await emap({
        commandid: "SearchStore", city, town, roadname: road, ID: "", StoreName: "",
        SpecialStore_Kind: "", leftMenuChecked: "", address: "",
      });
      return NextResponse.json({ stores: parseStores(xml).slice(0, 100) });
    }

    return NextResponse.json({ error: "Unsupported lookup mode." }, { status: 400 });
  } catch (error) {
    console.error("7-ELEVEN store lookup failed:", error);
    return NextResponse.json({ error: "門市資料暫時無法載入，請使用手動填寫。" }, { status: 503 });
  }
}
