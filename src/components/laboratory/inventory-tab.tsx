import { AssetsTab } from "@/components/laboratory/assets-tab"
import { StockTab } from "@/components/laboratory/stock-tab"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

/** Página "Almoxarifado" do laboratório: insumos e lotes (com o histórico de movimentações) e os equipamentos. */
export function InventoryTab() {
  return (
    <Tabs defaultValue="insumos">
      <TabsList>
        <TabsTrigger value="insumos">Insumos e lotes</TabsTrigger>
        <TabsTrigger value="equipamentos">Equipamentos</TabsTrigger>
      </TabsList>
      <TabsContent value="insumos" className="pt-3">
        <StockTab />
      </TabsContent>
      <TabsContent value="equipamentos" className="pt-3">
        <AssetsTab />
      </TabsContent>
    </Tabs>
  )
}
