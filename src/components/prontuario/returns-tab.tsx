import { ReturnCalendar } from "@/components/returns/return-calendar"
import { ReturnList } from "@/components/returns/return-list"
import { ReturnRequestButton } from "@/components/returns/return-request-dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export function DoctorReturnsTab() {
  return (
    <div className="flex flex-col gap-4">
      <ReturnRequestButton />
      <Tabs defaultValue="pedidos">
        <TabsList>
          <TabsTrigger value="pedidos">Pedidos</TabsTrigger>
          <TabsTrigger value="calendario">Calendário</TabsTrigger>
        </TabsList>
        <TabsContent value="pedidos">
          <ReturnList side="MEDICO" />
        </TabsContent>
        <TabsContent value="calendario">
          <ReturnCalendar side="MEDICO" />
        </TabsContent>
      </Tabs>
    </div>
  )
}
