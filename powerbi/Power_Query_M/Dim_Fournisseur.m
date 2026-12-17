let
    EnTetes = Table.PromoteHeaders(SourceExcel{[Item="Dim_Fournisseur", Kind="Sheet"]}[Data], [PromoteAllScalars=true]),
    Colonnes = Table.SelectColumns(EnTetes, {"FournisseurID", "Fournisseur"}),
    SansDoublonsExacts = Table.Distinct(Colonnes),
    Textes = Table.TransformColumns(SansDoublonsExacts, {{"FournisseurID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"Fournisseur", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else t, type nullable text}}),
    RequisVides = Table.SelectRows(Textes, each List.Contains(Record.ToList(Record.SelectFields(_, {"FournisseurID", "Fournisseur"})), null)),
    CleUnique = if Table.RowCount(RequisVides) > 0 then error "Dim_Fournisseur: champs requis manquants" else if Table.RowCount(Textes) <> List.Count(List.Distinct(Table.Column(Textes, "FournisseurID"))) then error "Dim_Fournisseur: doublons contradictoires" else Textes
in
    CleUnique
