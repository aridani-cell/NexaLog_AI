let
    EnTetes = Table.PromoteHeaders(SourceExcel{[Item="Fact_Stocks", Kind="Sheet"]}[Data], [PromoteAllScalars=true]),
    Colonnes = Table.SelectColumns(EnTetes, {"StockID", "EntrepotID", "ProduitID", "Physique", "Reserve", "Securite", "Seuil", "DateID"}),
    SansDoublonsExacts = Table.Distinct(Colonnes),
    Textes = Table.TransformColumns(SansDoublonsExacts, {{"StockID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"EntrepotID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"ProduitID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}}),
    Nombres = Table.TransformColumnTypes(Textes, {{"Physique", Int64.Type}, {"Reserve", Int64.Type}, {"Securite", Int64.Type}, {"Seuil", Int64.Type}, {"DateID", Int64.Type}}, "fr-MA"),
    RequisVides = Table.SelectRows(Nombres, each List.Contains(Record.ToList(Record.SelectFields(_, {"StockID", "EntrepotID", "ProduitID", "Physique", "Reserve", "Securite", "Seuil", "DateID"})), null)),
    CleUnique = if Table.RowCount(RequisVides) > 0 then error "Fact_Stocks: champs requis manquants" else if Table.RowCount(Nombres) <> List.Count(List.Distinct(Table.Column(Nombres, "StockID"))) then error "Fact_Stocks: doublons contradictoires" else Nombres,
    FK_EntrepotID = Table.NestedJoin(Table.SelectRows(CleUnique, each [EntrepotID] <> null), {"EntrepotID"}, Dim_Entrepot, {"EntrepotID"}, "Absent", JoinKind.LeftAnti),
    Controle_EntrepotID = if Table.RowCount(FK_EntrepotID) > 0 then error "Fact_Stocks: référence EntrepotID absente" else CleUnique,
    FK_ProduitID = Table.NestedJoin(Table.SelectRows(Controle_EntrepotID, each [ProduitID] <> null), {"ProduitID"}, Dim_Produit, {"ProduitID"}, "Absent", JoinKind.LeftAnti),
    Controle_ProduitID = if Table.RowCount(FK_ProduitID) > 0 then error "Fact_Stocks: référence ProduitID absente" else Controle_EntrepotID,
    FK_DateID = Table.NestedJoin(Table.SelectRows(Controle_ProduitID, each [DateID] <> null), {"DateID"}, Dim_Date, {"DateID"}, "Absent", JoinKind.LeftAnti),
    Controle_DateID = if Table.RowCount(FK_DateID) > 0 then error "Fact_Stocks: référence DateID absente" else Controle_ProduitID,
    Disponible = Table.AddColumn(Controle_DateID, "Disponible", each [Physique] - [Reserve], Int64.Type)
in
    Disponible
