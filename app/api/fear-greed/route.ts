import { NextResponse } from "next/server";
import { cmc, hasKey, sampleRecord } from "@/lib/cmc";

export async function GET() {
  const path = "/v3/fear-and-greed/latest";
  try {
    if (!hasKey()) {
      const response = { status: { note: "SAMPLE DATA" }, data: { value: 68, value_classification: "Greed", update_time: new Date().toISOString() } };
      return NextResponse.json({ ...sampleRecord(path, {}, response), value: 68, classification: "Greed" });
    }
    const r = await cmc(path, {}, 60);
    const { json, ...rec } = r;
    return NextResponse.json({ ...rec, value: Number(json.data.value), classification: String(json.data.value_classification) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
