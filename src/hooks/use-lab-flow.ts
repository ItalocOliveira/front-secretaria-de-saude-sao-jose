import { useQuery } from "@tanstack/react-query"
import { flow, type Criteria } from "@/api/lab-flow"
import { useLabChange } from "@/hooks/use-lab"
import { toast } from "@/components/ui/toast"
export function useSearch(criteria: Criteria, enabled: boolean) {
  return useQuery({
    queryKey: ["laboratory", "search", criteria],
    queryFn: ({ signal }) => flow.search(criteria, signal),
    enabled,
    gcTime: 0,
  })
}
export function useMonth(month: string) {
  return useQuery({
    queryKey: ["laboratory", "calendar", month],
    queryFn: ({ signal }) => flow.calendar(month, signal),
  })
}
export function useCatalog() {
  return useQuery({ queryKey: ["laboratory", "catalog"], queryFn: ({ signal }) => flow.catalog(signal) })
}
export function useSupplies() {
  return useQuery({ queryKey: ["laboratory", "stock"], queryFn: ({ signal }) => flow.stock(signal) })
}
export function useAssets() {
  return useQuery({ queryKey: ["laboratory", "assets"], queryFn: ({ signal }) => flow.assets(signal) })
}
export function useReports(id: string) {
  return useQuery({
    queryKey: ["laboratory", "reports", id],
    queryFn: ({ signal }) => flow.reports(id, signal),
    gcTime: 0,
  })
}
export function useAction() {
  const change = useLabChange(flow.change)
  return {
    pending: change.isPending,
    run: (path: string, body: object, done?: () => void) =>
      change.mutate(
        { path, body },
        {
          onSuccess: (r) => {
            toast.add({ title: path === "schedule" ? String(r.count) + " horários adicionados" : "Alteração salva." })
            done?.()
          },
          onError: (e) => toast.add({ title: e.message }),
        }
      ),
  }
}

export function useDoctors() {
  return useQuery({ queryKey: ["laboratory", "doctors"], queryFn: ({ signal }) => flow.doctors(signal) })
}
export function useSummary() {
  return useQuery({
    queryKey: ["laboratory", "summary"],
    queryFn: ({ signal }) => flow.summary(signal),
    refetchInterval: 60000,
  })
}
export function useHistory(criteria: import("@/api/lab-flow").HistoryQuery, enabled: boolean) {
  return useQuery({
    queryKey: ["laboratory", "stock-history", criteria],
    queryFn: ({ signal }) => flow.history(criteria, signal),
    enabled,
  })
}
