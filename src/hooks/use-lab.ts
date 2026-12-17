import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { lab } from "@/api/lab"
export function useOrders() {
  return useQuery({ queryKey: ["laboratory", "orders"], queryFn: ({ signal }) => lab.orders(signal) })
}
export function useExams() {
  return useQuery({ queryKey: ["laboratory", "exams"], queryFn: ({ signal }) => lab.exams(signal) })
}
export function useSlots() {
  return useQuery({ queryKey: ["laboratory", "slots"], queryFn: ({ signal }) => lab.slots(signal) })
}
export function useDetail(id: string) {
  return useQuery({
    queryKey: ["laboratory", "orders", id],
    queryFn: ({ signal }) => lab.detail(id, signal),
    gcTime: 0,
  })
}
export function useLabChange<T, R>(mutationFn: (body: T) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: () => client.invalidateQueries({ queryKey: ["laboratory"] }),
    gcTime: 0,
    retry: false,
  })
}
