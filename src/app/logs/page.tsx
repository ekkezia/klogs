import LogsIndex from "@/components/organism/logs-index/logs-index.component"

// Not reached while next.config.mjs redirects /logs → /#logs (the logs now live under the
// clock on the home page). Kept so removing that redirect brings the standalone page back.
const LogsPage = async ({ searchParams }: { searchParams?: { category?: string; q?: string } }) => {
  return <LogsIndex category={searchParams?.category} q={searchParams?.q} />
}

export default LogsPage
