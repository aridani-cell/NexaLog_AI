let
    EnTetes = Table.PromoteHeaders(SourceExcel{[Item="Fact_Commandes", Kind="Sheet"]}[Data], [PromoteAllScalars=true]),
    Colonnes = Table.SelectColumns(EnTetes, {"CommandeID", "DateID", "CreeLe", "ClientID", "EntrepotID", "Statut", "PromisLe", "PreparationLe", "PrepHeures", "MontantMAD"}),
    SansDoublonsExacts = Table.Distinct(Colonnes),
    Textes = Table.TransformColumns(SansDoublonsExacts, {{"CommandeID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"ClientID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"EntrepotID", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else Text.Upper(t, "fr-MA"), type nullable text}, {"Statut", each let t = if _ = null then "" else Text.Trim(Text.Clean(Text.From(_))) in if t = "" then null else t, type nullable text}}),
    Nombres = Table.TransformColumnTypes(Textes, {{"DateID", Int64.Type}, {"PrepHeures", type number}, {"MontantMAD", type number}}, "fr-MA"),
    Dates = Table.TransformColumns(Nombres, {{"CreeLe", each if _ = null or _ = "" then null else DateTimeZone.RemoveZone(DateTimeZone.From(Text.Trim(Text.From(_)), "fr-MA")), type nullable datetime}, {"PromisLe", each if _ = null or _ = "" then null else DateTimeZone.RemoveZone(DateTimeZone.From(Text.Trim(Text.From(_)), "fr-MA")), type nullable datetime}, {"PreparationLe", each if _ = null or _ = "" then null else DateTimeZone.RemoveZone(DateTimeZone.From(Text.Trim(Text.From(_)), "fr-MA")), type nullable datetime}}),
    ClientsDesLignes = Table.Group(Fact_LignesCommandes, {"CommandeID"}, {{"Clients", each List.Distinct(List.RemoveNulls([ClientID])), type list}}),
    ClientsUniques = Table.AddColumn(ClientsDesLignes, "ClientConnu", each if List.Count([Clients]) = 1 then [Clients]{0} else error "Client introuvable ou contradictoire dans les lignes", type text),
    Fusion = Table.NestedJoin(Dates, {"CommandeID"}, ClientsUniques, {"CommandeID"}, "Jointure", JoinKind.LeftOuter),
    ClientEtendu = Table.ExpandTableColumn(Fusion, "Jointure", {"ClientConnu"}, {"ClientConnu"}),
    ClientCorrige = Table.AddColumn(ClientEtendu, "ClientComplet", each if [ClientID] = null then [ClientConnu] else if [ClientConnu] <> null and [ClientID] <> [ClientConnu] then error "Client contradictoire" else [ClientID], type text),
    ClientRetabli = Table.RenameColumns(Table.RemoveColumns(ClientCorrige, {"ClientConnu", "ClientID"}), {{"ClientComplet", "ClientID"}}),
    RequisVides = Table.SelectRows(ClientRetabli, each List.Contains(Record.ToList(Record.SelectFields(_, {"CommandeID", "DateID", "CreeLe", "ClientID", "Statut", "PrepHeures", "MontantMAD"})), null)),
    CleUnique = if Table.RowCount(RequisVides) > 0 then error "Fact_Commandes: champs requis manquants" else if Table.RowCount(ClientRetabli) <> List.Count(List.Distinct(Table.Column(ClientRetabli, "CommandeID"))) then error "Fact_Commandes: doublons contradictoires" else ClientRetabli,
    FK_DateID = Table.NestedJoin(Table.SelectRows(CleUnique, each [DateID] <> null), {"DateID"}, Dim_Date, {"DateID"}, "Absent", JoinKind.LeftAnti),
    Controle_DateID = if Table.RowCount(FK_DateID) > 0 then error "Fact_Commandes: référence DateID absente" else CleUnique,
    FK_ClientID = Table.NestedJoin(Table.SelectRows(Controle_DateID, each [ClientID] <> null), {"ClientID"}, Dim_Client, {"ClientID"}, "Absent", JoinKind.LeftAnti),
    Controle_ClientID = if Table.RowCount(FK_ClientID) > 0 then error "Fact_Commandes: référence ClientID absente" else Controle_DateID,
    FK_EntrepotID = Table.NestedJoin(Table.SelectRows(Controle_ClientID, each [EntrepotID] <> null), {"EntrepotID"}, Dim_Entrepot, {"EntrepotID"}, "Absent", JoinKind.LeftAnti),
    Controle_EntrepotID = if Table.RowCount(FK_EntrepotID) > 0 then error "Fact_Commandes: référence EntrepotID absente" else Controle_ClientID
in
    Controle_EntrepotID
