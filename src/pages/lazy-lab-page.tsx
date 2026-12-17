import { lazy } from "react"
export const LabPage = lazy(() => import("@/pages/lab-page").then((m) => ({ default: m.LabPage })))
