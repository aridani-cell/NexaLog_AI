let
    EnTetes = Table.PromoteHeaders(SourceExcel{[Item="Fact_LignesCommandes", Kind="Sheet"]}[Data], [PromoteAllScalars=true]),
    Colonnes = Table.SelectColumns(EnTetes, {"LineID", "CommandeID", "DateID", "ClientID", "EntrepotID", "ProduitID", "Quantite", "Servie", "Rupture", "PrixMAD"}),
    SansDoublonsExacts = Table.Distinct(Colonnes),
    Textes = Table.TransformColumns(SansDoublonsExacts, {{"LineID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"CommandeID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"ClientID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"EntrepotID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"ProduitID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}}),
    Nombres = Table.TransformColumnTypes(Textes, {{"DateID", Int64.Type}, {"Quantite", Int64.Type}, {"Servie", Int64.Type}, {"Rupture", Int64.Type}, {"PrixMAD", type number}}, "fr-MA"),
    RequisVides = Table.SelectRows(Nombres, each List.Contains(Record.ToList(Record.SelectFields(_, {"LineID", "CommandeID", "DateID", "ClientID", "ProduitID", "Quantite", "Servie", "Rupture", "PrixMAD"})), null)),
    CleUnique = if Table.RowCount(RequisVides) > 0 then error "Fact_LignesCommandes: champs requis manquants" else if Table.RowCount(Nombres) <> List.Count(List.Distinct(Table.Column(Nombres, "LineID"))) then error "Fact_LignesCommandes: doublons contradictoires" else Nombres,
    FK_DateID = Table.NestedJoin(Table.SelectRows(CleUnique, each [DateID] <> null), {"DateID"}, Dim_Date, {"DateID"}, "Absent", JoinKind.LeftAnti),
    Controle_DateID = if Table.RowCount(FK_DateID) > 0 then error "Fact_LignesCommandes: référence DateID absente" else CleUnique,
    FK_ClientID = Table.NestedJoin(Table.SelectRows(Controle_DateID, each [ClientID] <> null), {"ClientID"}, Dim_Client, {"ClientID"}, "Absent", JoinKind.LeftAnti),
    Controle_ClientID = if Table.RowCount(FK_ClientID) > 0 then error "Fact_LignesCommandes: référence ClientID absente" else Controle_DateID,
    FK_EntrepotID = Table.NestedJoin(Table.SelectRows(Controle_ClientID, each [EntrepotID] <> null), {"EntrepotID"}, Dim_Entrepot, {"EntrepotID"}, "Absent", JoinKind.LeftAnti),
    Controle_EntrepotID = if Table.RowCount(FK_EntrepotID) > 0 then error "Fact_LignesCommandes: référence EntrepotID absente" else Controle_ClientID,
    FK_ProduitID = Table.NestedJoin(Table.SelectRows(Controle_EntrepotID, each [ProduitID] <> null), {"ProduitID"}, Dim_Produit, {"ProduitID"}, "Absent", JoinKind.LeftAnti),
    Controle_ProduitID = if Table.RowCount(FK_ProduitID) > 0 then error "Fact_LignesCommandes: référence ProduitID absente" else Controle_EntrepotID,
    MoisEpisode = Table.AddColumn(Controle_ProduitID, "MoisEpisode", each Number.IntegerDivide([DateID],100), Int64.Type)
in
    MoisEpisode
