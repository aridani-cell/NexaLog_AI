let
    Source = Table.PromoteHeaders(SourceExcel{[Item="Fact_Commandes", Kind="Sheet"]}[Data], [PromoteAllScalars=true]),
    Corrige = Fact_Commandes,
    Avant = Table.RowCount(Source), Apres = Table.RowCount(Corrige),
    VidesAvant = Table.RowCount(Table.SelectRows(Source, each [ClientID] = null or [ClientID] = "")),
    VidesApres = Table.RowCount(Table.SelectRows(Corrige, each [ClientID] = null or [ClientID] = "")),
    FormatAvant = Table.RowCount(Table.SelectRows(Source, each [EntrepotID] <> null and [EntrepotID] <> Text.Upper(Text.Trim([EntrepotID]), "fr-MA"))),
    FormatApres = Table.RowCount(Table.SelectRows(Corrige, each [EntrepotID] <> null and [EntrepotID] <> Text.Upper(Text.Trim([EntrepotID]), "fr-MA"))),
    Sortie = #table(type table [Controle = text, Avant = Int64.Type, Apres = Int64.Type], {{"Commandes", Avant, Apres},{"Doublons exacts", Avant-Table.RowCount(Table.Distinct(Source)), 0},{"Clients manquants", VidesAvant, VidesApres},{"Formats sites invalides", FormatAvant, FormatApres}})
in
    Sortie
