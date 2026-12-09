import { liveOrSample } from "@/lib/cmc";

export async function GET() {
  return liveOrSample(
    "/v3/fear-and-greed/latest",
    {},
    60,
    (json) => ({ value: Number(json.data.value), classification: String(json.data.value_classification) }),
    () => ({
      response: { status: { note: "SAMPLE DATA" }, data: { value: 68, value_classification: "Greed", update_time: new Date().toISOString() } },
      extra: { value: 68, classification: "Greed" },
    }),
  );
}
