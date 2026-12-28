import ChronicleMentions, {
  type MentionDatum,
} from "@/components/directory/ChronicleMentions";
export type HomieTagUsageDatum = MentionDatum;
export default function HomieTagUsageChart({ rows }: { rows: MentionDatum[] }) {
  return <ChronicleMentions directory="/cardattack/homies" rows={rows} />;
}
