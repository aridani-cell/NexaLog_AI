let
    EnTetes = Table.PromoteHeaders(SourceExcel{[Item="Dim_Client", Kind="Sheet"]}[Data], [PromoteAllScalars=true]),
    Colonnes = Table.SelectColumns(EnTetes, {"ClientID", "Ville", "Segment"}),
    SansDoublonsExacts = Table.Distinct(Colonnes),
    Textes = Table.TransformColumns(SansDoublonsExacts, {{"ClientID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"Ville", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else t, type nullable text}, {"Segment", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else t, type nullable text}}),
    RequisVides = Table.SelectRows(Textes, each List.Contains(Record.ToList(Record.SelectFields(_, {"ClientID", "Ville", "Segment"})), null)),
    CleUnique = if Table.RowCount(RequisVides) > 0 then error "Dim_Client: champs requis manquants" else if Table.RowCount(Textes) <> List.Count(List.Distinct(Table.Column(Textes, "ClientID"))) then error "Dim_Client: doublons contradictoires" else Textes
in
    CleUnique
