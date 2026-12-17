let
    EnTetes = Table.PromoteHeaders(SourceExcel{[Item="Dim_Date", Kind="Sheet"]}[Data], [PromoteAllScalars=true]),
    Colonnes = Table.SelectColumns(EnTetes, {"DateID", "Date", "Annee", "Mois", "Jour"}),
    SansDoublonsExacts = Table.Distinct(Colonnes),
    Textes = Table.TransformColumns(SansDoublonsExacts, {{"Mois", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else t, type nullable text}}),
    Nombres = Table.TransformColumnTypes(Textes, {{"DateID", Int64.Type}, {"Annee", Int64.Type}, {"Jour", Int64.Type}}, "fr-MA"),
    Dates = Table.TransformColumns(Nombres, {{"Date", each if _ = null or _ = "" then null else Date.From(_, "fr-MA"), type nullable date}}),
    RequisVides = Table.SelectRows(Dates, each List.Contains(Record.ToList(Record.SelectFields(_, {"DateID", "Date", "Annee", "Mois", "Jour"})), null)),
    CleUnique = if Table.RowCount(RequisVides) > 0 then error "Dim_Date: champs requis manquants" else if Table.RowCount(Dates) <> List.Count(List.Distinct(Table.Column(Dates, "DateID"))) then error "Dim_Date: doublons contradictoires" else Dates
in
    CleUnique
