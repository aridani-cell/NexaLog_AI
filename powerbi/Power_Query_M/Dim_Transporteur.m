let
    EnTetes = Table.PromoteHeaders(SourceExcel{[Item="Dim_Transporteur", Kind="Sheet"]}[Data], [PromoteAllScalars=true]),
    Colonnes = Table.SelectColumns(EnTetes, {"TransporteurID", "Transporteur", "TarifBase", "Fiabilite"}),
    SansDoublonsExacts = Table.Distinct(Colonnes),
    Textes = Table.TransformColumns(SansDoublonsExacts, {{"TransporteurID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"Transporteur", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else t, type nullable text}}),
    Nombres = Table.TransformColumnTypes(Textes, {{"TarifBase", type number}, {"Fiabilite", type number}}, "fr-MA"),
    RequisVides = Table.SelectRows(Nombres, each List.Contains(Record.ToList(Record.SelectFields(_, {"TransporteurID", "Transporteur", "TarifBase", "Fiabilite"})), null)),
    CleUnique = if Table.RowCount(RequisVides) > 0 then error "Dim_Transporteur: champs requis manquants" else if Table.RowCount(Nombres) <> List.Count(List.Distinct(Table.Column(Nombres, "TransporteurID"))) then error "Dim_Transporteur: doublons contradictoires" else Nombres
in
    CleUnique
