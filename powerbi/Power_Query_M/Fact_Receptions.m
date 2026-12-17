let
    EnTetes = Table.PromoteHeaders(SourceExcel{[Item="Fact_Receptions", Kind="Sheet"]}[Data], [PromoteAllScalars=true]),
    Colonnes = Table.SelectColumns(EnTetes, {"ReceptionID", "DateID", "ProduitID", "EntrepotID", "FournisseurID", "Quantite"}),
    SansDoublonsExacts = Table.Distinct(Colonnes),
    Textes = Table.TransformColumns(SansDoublonsExacts, {{"ReceptionID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"ProduitID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"EntrepotID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"FournisseurID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}}),
    Nombres = Table.TransformColumnTypes(Textes, {{"DateID", Int64.Type}, {"Quantite", Int64.Type}}, "fr-MA"),
    RequisVides = Table.SelectRows(Nombres, each List.Contains(Record.ToList(Record.SelectFields(_, {"ReceptionID", "DateID", "ProduitID", "EntrepotID", "FournisseurID", "Quantite"})), null)),
    CleUnique = if Table.RowCount(RequisVides) > 0 then error "Fact_Receptions: champs requis manquants" else if Table.RowCount(Nombres) <> List.Count(List.Distinct(Table.Column(Nombres, "ReceptionID"))) then error "Fact_Receptions: doublons contradictoires" else Nombres,
    FK_DateID = Table.NestedJoin(Table.SelectRows(CleUnique, each [DateID] <> null), {"DateID"}, Dim_Date, {"DateID"}, "Absent", JoinKind.LeftAnti),
    Controle_DateID = if Table.RowCount(FK_DateID) > 0 then error "Fact_Receptions: référence DateID absente" else CleUnique,
    FK_ProduitID = Table.NestedJoin(Table.SelectRows(Controle_DateID, each [ProduitID] <> null), {"ProduitID"}, Dim_Produit, {"ProduitID"}, "Absent", JoinKind.LeftAnti),
    Controle_ProduitID = if Table.RowCount(FK_ProduitID) > 0 then error "Fact_Receptions: référence ProduitID absente" else Controle_DateID,
    FK_EntrepotID = Table.NestedJoin(Table.SelectRows(Controle_ProduitID, each [EntrepotID] <> null), {"EntrepotID"}, Dim_Entrepot, {"EntrepotID"}, "Absent", JoinKind.LeftAnti),
    Controle_EntrepotID = if Table.RowCount(FK_EntrepotID) > 0 then error "Fact_Receptions: référence EntrepotID absente" else Controle_ProduitID,
    FK_FournisseurID = Table.NestedJoin(Table.SelectRows(Controle_EntrepotID, each [FournisseurID] <> null), {"FournisseurID"}, Dim_Fournisseur, {"FournisseurID"}, "Absent", JoinKind.LeftAnti),
    Controle_FournisseurID = if Table.RowCount(FK_FournisseurID) > 0 then error "Fact_Receptions: référence FournisseurID absente" else Controle_EntrepotID
in
    Controle_FournisseurID
