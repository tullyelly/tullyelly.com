# Search the dojo

## Baseline

Run `DOJO_BENCH=1 npm run test:prepared -- --runInBand site-search.test`
after content generation. The 433 published posts, four menu destinations
and empty identity snapshot took 100 ms for the first 13-query pass and
57, 53 and 50 ms warm. Each query reads posts, menu, aliases and metadata
once. No database or route lookup. First five title and href JSON bytes
were 94 for homies, 60 for restaurant reviews and 281 for Giannis.

Homies finds both directories, restaurant reviews finds Table Schema,
Giannis finds six stories, Giannis Lovefest finds its title and doom
vomitspit finds vomitspit. Unknown terms should stay empty. Greek Freak
and Giannnis miss Giannis. Missing passage targets are random sock in
vomitspit (1), 30732 in brickhead (2), 880998 and 2001 Upper Deck in lost
(4) and Cardboard Legacy in kohler (4).
