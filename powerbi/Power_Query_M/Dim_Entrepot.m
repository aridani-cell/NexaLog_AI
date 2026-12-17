let
    EnTetes = Table.PromoteHeaders(SourceExcel{[Item="Dim_Entrepot", Kind="Sheet"]}[Data], [PromoteAllScalars=true]),
    Colonnes = Table.SelectColumns(EnTetes, {"EntrepotID", "Entrepot", "Zone", "Capacite"}),
    SansDoublonsExacts = Table.Distinct(Colonnes),
    Textes = Table.TransformColumns(SansDoublonsExacts, {{"EntrepotID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"Entrepot", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else t, type nullable text}, {"Zone", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else t, type nullable text}}),
    Nombres = Table.TransformColumnTypes(Textes, {{"Capacite", Int64.Type}}, "fr-MA"),
    RequisVides = Table.SelectRows(Nombres, each List.Contains(Record.ToList(Record.SelectFields(_, {"EntrepotID", "Entrepot", "Zone", "Capacite"})), null)),
    CleUnique = if Table.RowCount(RequisVides) > 0 then error "Dim_Entrepot: champs requis manquants" else if Table.RowCount(Nombres) <> List.Count(List.Distinct(Table.Column(Nombres, "EntrepotID"))) then error "Dim_Entrepot: doublons contradictoires" else Nombres
in
    CleUnique
