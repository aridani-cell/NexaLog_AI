let
    EnTetes = Table.PromoteHeaders(SourceExcel{[Item="Fact_Inventaires", Kind="Sheet"]}[Data], [PromoteAllScalars=true]),
    Colonnes = Table.SelectColumns(EnTetes, {"InventaireID", "DateID", "EntrepotID", "ProduitID", "Theorique", "Compte", "Ecart", "Etiquette"}),
    SansDoublonsExacts = Table.Distinct(Colonnes),
    Textes = Table.TransformColumns(SansDoublonsExacts, {{"InventaireID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"EntrepotID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"ProduitID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}}),
    Nombres = Table.TransformColumnTypes(Textes, {{"DateID", Int64.Type}, {"Theorique", Int64.Type}, {"Compte", Int64.Type}, {"Ecart", Int64.Type}, {"Etiquette", Int64.Type}}, "fr-MA"),
    RequisVides = Table.SelectRows(Nombres, each List.Contains(Record.ToList(Record.SelectFields(_, {"InventaireID", "DateID", "EntrepotID", "ProduitID", "Theorique", "Compte", "Ecart"})), null)),
    CleUnique = if Table.RowCount(RequisVides) > 0 then error "Fact_Inventaires: champs requis manquants" else if Table.RowCount(Nombres) <> List.Count(List.Distinct(Table.Column(Nombres, "InventaireID"))) then error "Fact_Inventaires: doublons contradictoires" else Nombres,
    FK_DateID = Table.NestedJoin(Table.SelectRows(CleUnique, each [DateID] <> null), {"DateID"}, Dim_Date, {"DateID"}, "Absent", JoinKind.LeftAnti),
    Controle_DateID = if Table.RowCount(FK_DateID) > 0 then error "Fact_Inventaires: référence DateID absente" else CleUnique,
    FK_EntrepotID = Table.NestedJoin(Table.SelectRows(Controle_DateID, each [EntrepotID] <> null), {"EntrepotID"}, Dim_Entrepot, {"EntrepotID"}, "Absent", JoinKind.LeftAnti),
    Controle_EntrepotID = if Table.RowCount(FK_EntrepotID) > 0 then error "Fact_Inventaires: référence EntrepotID absente" else Controle_DateID,
    FK_ProduitID = Table.NestedJoin(Table.SelectRows(Controle_EntrepotID, each [ProduitID] <> null), {"ProduitID"}, Dim_Produit, {"ProduitID"}, "Absent", JoinKind.LeftAnti),
    Controle_ProduitID = if Table.RowCount(FK_ProduitID) > 0 then error "Fact_Inventaires: référence ProduitID absente" else Controle_EntrepotID
in
    Controle_ProduitID
