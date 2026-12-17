Table.FromColumns({List.Transform({10..60}, each _ / 10)}, type table [Valeur = number])
