let
    EnTetes = Table.PromoteHeaders(SourceExcel{[Item="Fact_MouvementsStocks", Kind="Sheet"]}[Data], [PromoteAllScalars=true]),
    Colonnes = Table.SelectColumns(EnTetes, {"MouvementID", "DateID", "Horodatage", "EntrepotID", "ProduitID", "Type", "Variation", "VariationReserve", "Reference"}),
    SansDoublonsExacts = Table.Distinct(Colonnes),
    Textes = Table.TransformColumns(SansDoublonsExacts, {{"MouvementID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"EntrepotID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"ProduitID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"Type", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else t, type nullable text}, {"Reference", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else t, type nullable text}}),
    Nombres = Table.TransformColumnTypes(Textes, {{"DateID", Int64.Type}, {"Variation", Int64.Type}, {"VariationReserve", Int64.Type}}, "fr-MA"),
    Dates = Table.TransformColumns(Nombres, {{"Horodatage", each if _ = null or _ = "" then null else DateTimeZone.RemoveZone(DateTimeZone.From(Text.Trim(Text.From(_)), "fr-MA")), type nullable datetime}}),
    RequisVides = Table.SelectRows(Dates, each List.Contains(Record.ToList(Record.SelectFields(_, {"MouvementID", "DateID", "Horodatage", "EntrepotID", "ProduitID", "Type", "Variation", "VariationReserve", "Reference"})), null)),
    CleUnique = if Table.RowCount(RequisVides) > 0 then error "Fact_MouvementsStocks: champs requis manquants" else if Table.RowCount(Dates) <> List.Count(List.Distinct(Table.Column(Dates, "MouvementID"))) then error "Fact_MouvementsStocks: doublons contradictoires" else Dates,
    FK_DateID = Table.NestedJoin(Table.SelectRows(CleUnique, each [DateID] <> null), {"DateID"}, Dim_Date, {"DateID"}, "Absent", JoinKind.LeftAnti),
    Controle_DateID = if Table.RowCount(FK_DateID) > 0 then error "Fact_MouvementsStocks: référence DateID absente" else CleUnique,
    FK_EntrepotID = Table.NestedJoin(Table.SelectRows(Controle_DateID, each [EntrepotID] <> null), {"EntrepotID"}, Dim_Entrepot, {"EntrepotID"}, "Absent", JoinKind.LeftAnti),
    Controle_EntrepotID = if Table.RowCount(FK_EntrepotID) > 0 then error "Fact_MouvementsStocks: référence EntrepotID absente" else Controle_DateID,
    FK_ProduitID = Table.NestedJoin(Table.SelectRows(Controle_EntrepotID, each [ProduitID] <> null), {"ProduitID"}, Dim_Produit, {"ProduitID"}, "Absent", JoinKind.LeftAnti),
    Controle_ProduitID = if Table.RowCount(FK_ProduitID) > 0 then error "Fact_MouvementsStocks: référence ProduitID absente" else Controle_EntrepotID
in
    Controle_ProduitID
