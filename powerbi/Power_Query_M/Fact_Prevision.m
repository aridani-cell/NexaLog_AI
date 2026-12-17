let
    EnTetes = Table.PromoteHeaders(SourceExcel{[Item="Fact_Prevision", Kind="Sheet"]}[Data], [PromoteAllScalars=true]),
    Colonnes = Table.SelectColumns(EnTetes, {"PrevisionID", "DateID", "ProduitID", "EntrepotID", "DemandePrevue", "BorneBasse", "BorneHaute"}),
    SansDoublonsExacts = Table.Distinct(Colonnes),
    Textes = Table.TransformColumns(SansDoublonsExacts, {{"PrevisionID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"ProduitID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"EntrepotID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}}),
    Nombres = Table.TransformColumnTypes(Textes, {{"DateID", Int64.Type}, {"DemandePrevue", type number}, {"BorneBasse", type number}, {"BorneHaute", type number}}, "fr-MA"),
    RequisVides = Table.SelectRows(Nombres, each List.Contains(Record.ToList(Record.SelectFields(_, {"PrevisionID", "DateID", "ProduitID", "EntrepotID", "DemandePrevue"})), null)),
    CleUnique = if Table.RowCount(RequisVides) > 0 then error "Fact_Prevision: champs requis manquants" else if Table.RowCount(Nombres) <> List.Count(List.Distinct(Table.Column(Nombres, "PrevisionID"))) then error "Fact_Prevision: doublons contradictoires" else Nombres,
    FK_DateID = Table.NestedJoin(Table.SelectRows(CleUnique, each [DateID] <> null), {"DateID"}, Dim_Date, {"DateID"}, "Absent", JoinKind.LeftAnti),
    Controle_DateID = if Table.RowCount(FK_DateID) > 0 then error "Fact_Prevision: référence DateID absente" else CleUnique,
    FK_ProduitID = Table.NestedJoin(Table.SelectRows(Controle_DateID, each [ProduitID] <> null), {"ProduitID"}, Dim_Produit, {"ProduitID"}, "Absent", JoinKind.LeftAnti),
    Controle_ProduitID = if Table.RowCount(FK_ProduitID) > 0 then error "Fact_Prevision: référence ProduitID absente" else Controle_DateID,
    FK_EntrepotID = Table.NestedJoin(Table.SelectRows(Controle_ProduitID, each [EntrepotID] <> null), {"EntrepotID"}, Dim_Entrepot, {"EntrepotID"}, "Absent", JoinKind.LeftAnti),
    Controle_EntrepotID = if Table.RowCount(FK_EntrepotID) > 0 then error "Fact_Prevision: référence EntrepotID absente" else Controle_ProduitID
in
    Controle_EntrepotID
