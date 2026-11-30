-- WU-1301; WU-1285 under WU-1245. Prepared only; James executes development then approved production.
-- Add only reviewed missing sports and comic memberships; preserve all existing identities and edges.
-- After success run db/operations/104_record_applied.sql. Stop on failure.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
SET LOCAL search_path=pg_catalog;
SELECT pg_advisory_xact_lock(hashtextextended('cipher:homie-tag-identity',0));
LOCK TABLE dojo.homie,dojo.clan,dojo.tags IN SHARE MODE;
LOCK TABLE dojo.tag_relation IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE dojo.schema_migration IN SHARE MODE;
DO $prerequisite$
BEGIN
 IF current_setting('transaction_isolation')<>'read committed' THEN
  RAISE EXCEPTION '104: READ COMMITTED required';
 END IF;
 IF current_database()<>'tullyelly_db' THEN RAISE EXCEPTION '104: unexpected database'; END IF;
 IF NOT EXISTS(SELECT 1 FROM dojo.schema_migration
  WHERE filename='103_add_sixers_hawks_magic_memberships.sql'
  AND checksum='b334dc3145684754907a8f946613c8836623bde7ec3ba62b3ce5af6f1349e3d3'
  AND checksum_algorithm='sha256' AND status='applied'
  AND applied_at IS NOT NULL AND error_message IS NULL) THEN
  RAISE EXCEPTION '104: reviewed 103 prerequisite missing or conflicting';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM dojo.schema_migration
  WHERE filename='098_protect_homie_tag_identity.sql'
   AND checksum='c7aae080b61d34d5a6e25ac861e3304153dbeb091401ec60c0f38dd46d13722d'
   AND checksum_algorithm='sha256' AND status='applied'
   AND applied_at IS NOT NULL AND error_message IS NULL)
 OR to_regprocedure('dojo.homie_tag_reserved_reason(integer)') IS NULL THEN
  RAISE EXCEPTION '104: installed identity protection prerequisite missing';
 END IF;
END;
$prerequisite$;
DO $history$
BEGIN
 IF EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename LIKE '104%') THEN
  RAISE EXCEPTION '104: recorded history exists; inspect effects instead of replaying';
 END IF;
END;
$history$;
CREATE TEMP TABLE clan_audit_seed (
 homie_id bigint, homie_name text, source_slug text, clan_id bigint,
 clan_name text, clan_slug text, evidence_url text NOT NULL, scope text NOT NULL,
 drafted integer, source_tag_id integer, target_tag_id integer,
 evidence_location text, participation text,
 basis text NOT NULL, continuity text, character_identity text,
 PRIMARY KEY(source_slug,clan_slug),
 CHECK(evidence_url LIKE 'https://%'),
 CHECK((basis='played_for' AND scope IN ('college','professional')
        AND continuity IS NULL AND character_identity IS NULL)
    OR (basis='fictional_team_member' AND scope='comics'
        AND continuity IS NOT NULL AND btrim(continuity)<>''
        AND character_identity IS NOT NULL AND btrim(character_identity)<>''))
) ON COMMIT DROP;
INSERT INTO clan_audit_seed VALUES
  (510,'Malik Osborne','malik-osborne',1,'Florida State Seminoles','noles','https://seminoles.com/documents/download/2024/4/12/Updated_MBB_Media_Book_2023-24.pdf','college',2022,616,337,'PDF pp. 18, 42, 86-90','Seminoles career records and playing-season rosters; Mayes is Tharon, not Xavier','played_for',NULL,NULL),
  (722,'Tharon Mayes','tharon',1,'Florida State Seminoles','noles','https://seminoles.com/documents/download/2024/4/12/Updated_MBB_Media_Book_2023-24.pdf','college',1991,601,337,'PDF pp. 18, 42, 86-90','Seminoles career records and playing-season rosters; Mayes is Tharon, not Xavier','played_for',NULL,NULL),
  (801,'RaiQuan Gray','raiquan',1,'Florida State Seminoles','noles','https://seminoles.com/documents/download/2024/4/12/Updated_MBB_Media_Book_2023-24.pdf','college',2021,615,337,'PDF pp. 18, 42, 86-90','Seminoles career records and playing-season rosters; Mayes is Tharon, not Xavier','played_for',NULL,NULL),
  (127,'Rudy Gobert','gobert',2,'Minnesota Timberwolves','t-wolves','https://www.nba.com/news/timberwolves-suns-takeaways-game-2-2024-nba-playoffs','professional',2013,591,330,'','Minnesota Game 2 playoff participation in 2024','played_for',NULL,NULL),
  (1403,'Jaden McDaniels','jaden',2,'Minnesota Timberwolves','t-wolves','https://www.nba.com/news/timberwolves-suns-takeaways-game-2-2024-nba-playoffs','professional',2020,586,330,'','Minnesota Game 2 playoff participation in 2024','played_for',NULL,NULL),
  (331,'Goran Dragić','goran',4,'Miami Heat','heat-culture','https://www.nba.com/news/goran-dragic-signs-with-brooklyn-nets','professional',2008,576,23,'','Official release records previous playing teams; five Toronto games; Spurs rights excluded','played_for',NULL,NULL),
  (509,'Dan Majerle','thunder-dan',4,'Miami Heat','heat-culture','https://www.nba.com/cavaliers/features/cavalist-130601','professional',1988,575,23,'','Miami playing seasons described after Cleveland','played_for',NULL,NULL),
  (701,'Johnny Davis','johnny-davis',5,'Wisconsin Badgers','bucky','https://uwbadgers.com/documents/download/2021/12/9/Gm10_WIS_OhioState_GameNotes_121121.pdf','college',2022,606,24,'Johnny Davis profile','Played all 31 Wisconsin games in prior season','played_for',NULL,NULL),
  (1107,'Don Majkowski','magic-man',6,'Green Bay Packers','lombardi','https://www.packers.com/history/hof/don-majkowski','professional',1987,590,25,'','Packers playing-career Hall of Fame biography','played_for',NULL,NULL),
  (331,'Goran Dragić','goran',9,'Houston Rockets','rockets','https://www.nba.com/news/goran-dragic-signs-with-brooklyn-nets','professional',2008,576,380,'','Official release records previous playing teams; five Toronto games; Spurs rights excluded','played_for',NULL,NULL),
  (507,'Carmelo Anthony','melo',9,'Houston Rockets','rockets','https://api-hub.nba.com/news/nba-players-with-most-seasons-played-in-history','professional',2003,531,380,'','NBA career team summary lists Houston','played_for',NULL,NULL),
  (922,'Christian Yelich','yeli',16,'Milwaukee Brewers','brew-crew','https://www.mlb.com/brewers/news/christian-yelich-reaches-30-steals','professional',2010,610,387,'','Brewers game-winning double and three steals in September 2019','played_for',NULL,NULL),
  (507,'Carmelo Anthony','melo',17,'Portland Trail Blazers','blazers','https://api-hub.nba.com/news/nba-players-with-most-seasons-played-in-history','professional',2003,531,388,'','NBA career team summary lists Portland','played_for',NULL,NULL),
  (1303,'Dražen Petrović','drazen',17,'Portland Trail Blazers','blazers','https://www.nba.com/news/history-nba-legend-drazen-petrovic','professional',1986,584,388,'','77 Portland rookie games in 1989-90','played_for',NULL,NULL),
  (331,'Goran Dragić','goran',18,'Phoenix Suns','suns','https://www.nba.com/news/goran-dragic-signs-with-brooklyn-nets','professional',2008,576,389,'','Official release records previous playing teams; five Toronto games; Spurs rights excluded','played_for',NULL,NULL),
  (509,'Dan Majerle','thunder-dan',18,'Phoenix Suns','suns','https://www.nba.com/cavaliers/features/cavalist-130601','professional',1988,575,389,'','Seven earlier Phoenix playing seasons described','played_for',NULL,NULL),
  (507,'Carmelo Anthony','melo',21,'Los Angeles Lakers','purple-and-gold','https://api-hub.nba.com/news/nba-players-with-most-seasons-played-in-history','professional',2003,531,503,'','NBA career team summary lists Lakers','played_for',NULL,NULL),
  (512,'Vlade Divac','vlade-da-di',21,'Los Angeles Lakers','purple-and-gold','https://lalweb.blob.core.windows.net/public/lakers/media-relations/2025-26-Lakers-Media-Guide.pdf','professional',1989,588,503,'Lakers historical player statistics','Divac Lakers playing-season statistics','played_for',NULL,NULL),
  (534,'Paul Pierce','the-truth',22,'Boston Celtics','green-beer','https://www.nba.com/news/2021-class-made-multiple-stops-en-route-to-hall-of-fame','professional',1998,569,510,'','Boston playing career, 1102 games','played_for',NULL,NULL),
  (331,'Goran Dragić','goran',24,'Toronto Raptors','raptors','https://www.nba.com/news/goran-dragic-signs-with-brooklyn-nets','professional',2008,576,518,'','Official release records previous playing teams; five Toronto games; Spurs rights excluded','played_for',NULL,NULL),
  (104,'Chris Webber','timeout',27,'Golden State Warriors','splash-bros','https://www.nba.com/news/2021-class-made-multiple-stops-en-route-to-hall-of-fame','professional',1993,83,530,'','Golden State playing career including nine final appearances','played_for',NULL,NULL),
  (432,'Shaquille O''Neal','diesel',28,'Cleveland Cavaliers','cavs','https://api-hub.nba.com/news/nba-players-with-most-seasons-played-in-history','professional',1992,347,532,'','NBA career team summary lists Cleveland','played_for',NULL,NULL),
  (509,'Dan Majerle','thunder-dan',28,'Cleveland Cavaliers','cavs','https://www.nba.com/cavaliers/features/cavalist-130601','professional',1988,575,532,'','All 82 Cleveland regular-season games in 1995-96','played_for',NULL,NULL),
  (534,'Paul Pierce','the-truth',32,'Los Angeles Clippers','aspiration','https://www.nba.com/news/2021-class-made-multiple-stops-en-route-to-hall-of-fame','professional',1998,569,567,'','Clippers playing career after Washington','played_for',NULL,NULL),
  (342,'Robin Lopez','sideshow-bob',35,'Orlando Magic','magic-kingdom','https://magicweb.blob.core.windows.net/resources/communications/orlando-magic-media-guide-2025-26.pdf','professional',2008,612,580,'PDF pp. 83, 176, 191','Magic season appearances and historical player statistics','played_for',NULL,NULL),
  (800,'Anthony Avent','avent',35,'Orlando Magic','magic-kingdom','https://magicweb.blob.core.windows.net/resources/communications/orlando-magic-media-guide-2025-26.pdf','professional',1991,624,580,'PDF pp. 83, 176, 191','Magic season appearances and historical player statistics','played_for',NULL,NULL),
  (822,'Franz Wagner','franz',35,'Orlando Magic','magic-kingdom','https://magicweb.blob.core.windows.net/resources/communications/orlando-magic-media-guide-2025-26.pdf','professional',2021,605,580,'PDF pp. 83, 176, 191','Magic season appearances and historical player statistics','played_for',NULL,NULL),
  (911,'Gary Harris','gary-harris',35,'Orlando Magic','magic-kingdom','https://magicweb.blob.core.windows.net/resources/communications/orlando-magic-media-guide-2025-26.pdf','professional',2014,614,580,'PDF p. 186','Gary Harris historical Magic statistics','played_for',NULL,NULL),
  (23,'Michael Jordan','mike',36,'Washington Wizards','wizards','https://library.sfo2.cdn.digitaloceanspaces.com/publications/basketball/yearbooks/KWASBMG-2015.pdf','professional',1984,57,582,'PDF pp. 194-219; printed pp. 205-230','Historical playing statistics in team publication','played_for',NULL,NULL),
  (104,'Chris Webber','timeout',36,'Washington Wizards','wizards','https://library.sfo2.cdn.digitaloceanspaces.com/publications/basketball/yearbooks/KWASBMG-2015.pdf','professional',1993,83,582,'PDF pp. 194-219; printed pp. 205-230','Historical playing statistics in team publication','played_for',NULL,NULL),
  (125,'Juwan Howard','juwan',36,'Washington Wizards','wizards','https://library.sfo2.cdn.digitaloceanspaces.com/publications/basketball/yearbooks/KWASBMG-2015.pdf','professional',1994,517,582,'PDF pp. 194-219; printed pp. 205-230','Historical playing statistics in team publication','played_for',NULL,NULL),
  (202,'Mitch Richmond','mitch-richmond',36,'Washington Wizards','wizards','https://library.sfo2.cdn.digitaloceanspaces.com/publications/basketball/yearbooks/KWASBMG-2015.pdf','professional',1988,449,582,'PDF pp. 194-219; printed pp. 205-230','Historical playing statistics in team publication','played_for',NULL,NULL),
  (310,'Bob Dandridge','bob-dandridge',36,'Washington Wizards','wizards','https://library.sfo2.cdn.digitaloceanspaces.com/publications/basketball/yearbooks/KWASBMG-2015.pdf','professional',1969,467,582,'PDF pp. 194-219; printed pp. 205-230','Historical playing statistics in team publication','played_for',NULL,NULL),
  (430,'Marty Conlon','marty',36,'Washington Wizards','wizards','https://library.sfo2.cdn.digitaloceanspaces.com/publications/basketball/yearbooks/KWASBMG-2015.pdf','professional',1991,618,582,'PDF pp. 194-219; printed pp. 205-230','Historical playing statistics in team publication','played_for',NULL,NULL),
  (534,'Paul Pierce','the-truth',36,'Washington Wizards','wizards','https://www.nba.com/news/2021-class-made-multiple-stops-en-route-to-hall-of-fame','professional',1998,569,582,'','Played in Washington after Boston','played_for',NULL,NULL),
  (701,'Johnny Davis','johnny-davis',36,'Washington Wizards','wizards','https://www.nba.com/bucks/news/milwaukee-bucks-sign-alex-antetokounmpo-johnny-davis-and-jeremiah-tilmon','professional',2022,606,582,'','2022 draftee played first three NBA seasons with Washington; not older Pacers Johnny Davis','played_for',NULL,NULL),
  (708,'Moses Malone','moses',36,'Washington Wizards','wizards','https://library.sfo2.cdn.digitaloceanspaces.com/publications/basketball/yearbooks/KWASBMG-2015.pdf','professional',1974,545,582,'PDF pp. 194-219; printed pp. 205-230','Historical playing statistics in team publication','played_for',NULL,NULL),
  (35,'Kevin Durant','kd',37,'Oklahoma City Thunder','zombie-sonics','https://statsdmz.nba.com/pdfs/20081129/20081129_OKCMEM_book.pdf','professional',2007,342,583,'Official scorer report, final box','Positive playing minutes for Thunder; not DNP rows','played_for',NULL,NULL),
  (102,'Shai Gilgeous-Alexander','shai-gilgeous-alexander',37,'Oklahoma City Thunder','zombie-sonics','https://cdn.nba.com/teams/uploads/sites/1610612760/2025/10/Thunder-Media-Guide-2025-26_WEB.pdf','professional',2018,424,583,'Shai and Chet player career statistics','Thunder regular-season appearances; injured rookie season alone excluded','played_for',NULL,NULL),
  (107,'Chet Holmgren','impossible-chet',37,'Oklahoma City Thunder','zombie-sonics','https://cdn.nba.com/teams/uploads/sites/1610612760/2025/10/Thunder-Media-Guide-2025-26_WEB.pdf','professional',2022,341,583,'Shai and Chet player career statistics','Thunder regular-season appearances; injured rookie season alone excluded','played_for',NULL,NULL),
  (142,'Dāvis Bertāns','davis-bertans',37,'Oklahoma City Thunder','zombie-sonics','https://www.nba.com/thunder/news/acquires-hayward-240208','professional',2011,444,583,'','15 Thunder appearances before 2024 trade','played_for',NULL,NULL),
  (213,'James Harden','beard',37,'Oklahoma City Thunder','zombie-sonics','https://cdn.nba.com/teams/uploads/sites/1610612748/2023/11/2023-24-Miami-Heat-Media-Guide_39884007.pdf','professional',2009,363,583,'2012 NBA Finals, June 19 game','Durant 43 points and Harden 10 rebounds for Oklahoma City','played_for',NULL,NULL),
  (324,'Desmond Mason','desmond',37,'Oklahoma City Thunder','zombie-sonics','https://statsdmz.nba.com/pdfs/20081129/20081129_OKCMEM_book.pdf','professional',2000,515,583,'Official scorer report, final box','Positive playing minutes for Thunder; not DNP rows','played_for',NULL,NULL),
  (507,'Carmelo Anthony','melo',37,'Oklahoma City Thunder','zombie-sonics','https://www.nba.com/news/carmelo-anthony-reunion-tour-nuggets-knicks-thunder','professional',2003,531,583,'','78 Thunder starts in 2017-18','played_for',NULL,NULL),
  (608,'Joe Smith','joe-smith',37,'Oklahoma City Thunder','zombie-sonics','https://statsdmz.nba.com/pdfs/20081129/20081129_OKCMEM_book.pdf','professional',1995,282,583,'Official scorer report, final box','Positive playing minutes for Thunder; not DNP rows','played_for',NULL,NULL),
  (1203,'Chris Paul','cp3',37,'Oklahoma City Thunder','zombie-sonics','https://www.nba.com/thunder/news/release-paul-200916','professional',2005,345,583,'','70 Thunder appearances in 2019-20','played_for',NULL,NULL),
  (24,'Ken Griffey Jr.','ken-griffey-jr',38,'Cincinnati Reds','big-red-machine','https://www.mlb.com/reds/hall-of-fame/alumni/directory','professional',1989,400,593,'','Reds playing-career biographies','played_for',NULL,NULL),
  (244,'Eric Davis','eric-davis',38,'Cincinnati Reds','big-red-machine','https://www.mlb.com/reds/hall-of-fame/alumni/directory','professional',1980,462,593,'','Reds playing-career biographies','played_for',NULL,NULL),
  (91,'Dennis Rodman','the-worm',39,'Detroit Pistons','detroit-basketball','https://www.nba.com/pistons/gallery/top-pistons-draft-picks','professional',1986,514,596,'','Team retrospective explicitly lists Pistons playing-career years','played_for',NULL,NULL),
  (104,'Chris Webber','timeout',39,'Detroit Pistons','detroit-basketball','https://www.nba.com/news/2021-class-made-multiple-stops-en-route-to-hall-of-fame','professional',1993,83,596,'','Detroit playing stint after Philadelphia','played_for',NULL,NULL),
  (111,'Isiah Thomas','zeke',39,'Detroit Pistons','detroit-basketball','https://www.nba.com/pistons/gallery/top-pistons-draft-picks','professional',1981,581,596,'','Team retrospective explicitly lists Pistons playing-career years','played_for',NULL,NULL),
  (304,'Joe Dumars','joe-dumars',39,'Detroit Pistons','detroit-basketball','https://www.nba.com/pistons/gallery/top-pistons-draft-picks','professional',1985,464,596,'','Team retrospective explicitly lists Pistons playing-career years','played_for',NULL,NULL),
  (433,'Grant Hill','drinks-sprite',39,'Detroit Pistons','detroit-basketball','https://www.nba.com/pistons/gallery/top-pistons-draft-picks','professional',1994,338,596,'','Team retrospective explicitly lists Pistons playing-career years','played_for',NULL,NULL),
  (607,'Thon Maker','thon-maker',39,'Detroit Pistons','detroit-basketball','https://www.nba.com/pistons/features/drummonds-ninth-20-20-leads-pistons-third-straight-win-newcomers-debut','professional',2016,493,596,'','Maker entered game in first quarter for Detroit','played_for',NULL,NULL),
  (1103,'Brandon Jennings','bucks-in-six',39,'Detroit Pistons','detroit-basketball','https://www.nba.com/pistons/news/detroit-pistons-acquire-forward-tobias-harris','professional',2009,100,596,'','41 Pistons appearances in previous season','played_for',NULL,NULL),
  (35,'Kevin Durant','kd',40,'Seattle SuperSonics','sonics','https://ak-static-int.nba.com/wp-content/uploads/sites/3/2016/10/2016-17-Media-Guide-Warriors.pdf','professional',2007,342,600,'Kevin Durant: 2007-08 highlights','80 Seattle starts in rookie season, separate from Oklahoma City era','played_for',NULL,NULL),
  (40,'Ervin Johnson','not-magic',40,'Seattle SuperSonics','sonics','https://www.nba.com/player/911','professional',1993,621,600,'','81 Seattle games in 1995-96; Ervin Johnson, not Magic Johnson','played_for',NULL,NULL),
  (42,'Vin Baker','vin',40,'Seattle SuperSonics','sonics','https://www.nba.com/news/history-all-nba-teams','professional',1993,87,600,'','Seattle All-NBA selection in 1997-98','played_for',NULL,NULL),
  (140,'Shawn Kemp','reign-man',40,'Seattle SuperSonics','sonics','https://www.nba.com/watch/video/1996-finals-gm-4-kemp-payton-deny-bulls-sweep','professional',1989,66,600,'','Kemp 25 points and Payton 21 in Seattle Finals victory','played_for',NULL,NULL),
  (143,'Jack Sikma','jack-sikma',40,'Seattle SuperSonics','sonics','https://www.nba.com/timberwolves/news/wolves-assistant-coach-jack-sikma-raises-12th-man-flag-seahawks-game','professional',1977,445,600,'','Nine playing seasons in Seattle, 1977-86; coaching excluded','played_for',NULL,NULL),
  (220,'Gary Payton','the-glove',40,'Seattle SuperSonics','sonics','https://www.nba.com/watch/video/1996-finals-gm-4-kemp-payton-deny-bulls-sweep','professional',1990,107,600,'','Kemp 25 points and Payton 21 in Seattle Finals victory','played_for',NULL,NULL),
  (240,'Frank Brickowski','brickowski',40,'Seattle SuperSonics','sonics','https://www.nba.com/game/uth-vs-sea-0029501020/box-score','professional',1981,603,600,'','Brickowski played 13 minutes and scored seven Seattle points','played_for',NULL,NULL),
  (324,'Desmond Mason','desmond',40,'Seattle SuperSonics','sonics','https://www.nba.com/player/2046/desmond-mason','professional',2000,515,600,'','Seattle season playing totals; 75 games in 2001-02','played_for',NULL,NULL),
  (333,'Patrick Ewing','the-ewing-theory',40,'Seattle SuperSonics','sonics','https://www.nba.com/news/history-nba-legend-patrick-ewing','professional',1985,80,600,'','Seattle playing season before Orlando; subsequent coaching excluded','played_for',NULL,NULL),
  (334,'Ray Allen','jesus',40,'Seattle SuperSonics','sonics','https://www.hoophall.com/hall-of-famers/ray-allen','professional',1996,49,600,'','Four Seattle All-Star selections after 2003 move','played_for',NULL,NULL),
  (422,'Ricky Pierce','ricky-pierce',40,'Seattle SuperSonics','sonics','https://www.nba.com/game/sea-vs-bos-0029200234/box-score','professional',1982,483,600,'','Ricky Pierce played 23 minutes for Seattle','played_for',NULL,NULL),
  (1003,'Dale Ellis','dale',40,'Seattle SuperSonics','sonics','https://www.nba.com/player/107/dale-ellis','professional',1983,625,600,'','Seattle career season statistics, including 48 games in 1998-99','played_for',NULL,NULL),
  (100,'Tyrese Haliburton','tyrese',41,'Indiana Pacers','pacers','https://cdn.nba.com/teams/uploads/sites/1610612754/2025/10/2025-26-Indiana-Pacers-Media-Guide-web.pdf','professional',2020,86,609,'PDF pp. 294-348','Historical playing statistics in team publication','played_for',NULL,NULL),
  (105,'Jalen Rose','jalen',41,'Indiana Pacers','pacers','https://cdn.nba.com/teams/uploads/sites/1610612754/2025/10/2025-26-Indiana-Pacers-Media-Guide-web.pdf','professional',1994,557,609,'PDF pp. 294-348','Historical playing statistics in team publication','played_for',NULL,NULL),
  (109,'Justin Holiday','justin',41,'Indiana Pacers','pacers','https://cdn.nba.com/teams/uploads/sites/1610612754/2025/10/2025-26-Indiana-Pacers-Media-Guide-web.pdf','professional',2012,51,609,'PDF pp. 294-348','Historical playing statistics in team publication','played_for',NULL,NULL),
  (110,'Tim Hardaway','utep-two-step',41,'Indiana Pacers','pacers','https://cdn.nba.com/teams/uploads/sites/1610612754/2025/10/2025-26-Indiana-Pacers-Media-Guide-web.pdf','professional',1989,574,609,'PDF pp. 294-348','Historical playing statistics in team publication','played_for',NULL,NULL),
  (113,'Malcolm Brogdon','malcolm-brogdon',41,'Indiana Pacers','pacers','https://cdn.nba.com/teams/uploads/sites/1610612754/2025/10/2025-26-Indiana-Pacers-Media-Guide-web.pdf','professional',2016,431,609,'PDF pp. 294-348','Historical playing statistics in team publication','played_for',NULL,NULL),
  (117,'Chris Mullin','chris-mullin',41,'Indiana Pacers','pacers','https://cdn.nba.com/teams/uploads/sites/1610612754/2025/10/2025-26-Indiana-Pacers-Media-Guide-web.pdf','professional',1985,434,609,'PDF pp. 294-348','Historical playing statistics in team publication','played_for',NULL,NULL),
  (131,'Reggie Miller','reggie-miller',41,'Indiana Pacers','pacers','https://cdn.nba.com/teams/uploads/sites/1610612754/2025/10/2025-26-Indiana-Pacers-Media-Guide-web.pdf','professional',1987,441,609,'PDF pp. 294-348','Historical playing statistics in team publication','played_for',NULL,NULL),
  (203,'Aaron Holiday','aaron-holiday',41,'Indiana Pacers','pacers','https://cdn.nba.com/teams/uploads/sites/1610612754/2025/10/2025-26-Indiana-Pacers-Media-Guide-web.pdf','professional',2018,450,609,'PDF pp. 294-348','Historical playing statistics in team publication','played_for',NULL,NULL),
  (305,'Jeff Teague','jeff',41,'Indiana Pacers','pacers','https://cdn.nba.com/teams/uploads/sites/1610612754/2025/10/2025-26-Indiana-Pacers-Media-Guide-web.pdf','professional',2009,48,609,'PDF pp. 294-348','Historical playing statistics in team publication','played_for',NULL,NULL),
  (422,'Ricky Pierce','ricky-pierce',41,'Indiana Pacers','pacers','https://cdn.nba.com/teams/uploads/sites/1610612754/2025/10/2025-26-Indiana-Pacers-Media-Guide-web.pdf','professional',1982,483,609,'PDF pp. 294-348','Historical playing statistics in team publication','played_for',NULL,NULL),
  (511,'T.J. Ford','t-j-ford',41,'Indiana Pacers','pacers','https://cdn.nba.com/teams/uploads/sites/1610612754/2025/10/2025-26-Indiana-Pacers-Media-Guide-web.pdf','professional',2003,488,609,'PDF pp. 294-348','Historical playing statistics in team publication','played_for',NULL,NULL),
  (513,'Jordan Nwora','nwora',41,'Indiana Pacers','pacers','https://cdn.nba.com/teams/uploads/sites/1610612754/2025/10/2025-26-Indiana-Pacers-Media-Guide-web.pdf','professional',2020,60,609,'PDF pp. 294-348','Historical playing statistics in team publication','played_for',NULL,NULL),
  (703,'George Hill','blm',41,'Indiana Pacers','pacers','https://cdn.nba.com/teams/uploads/sites/1610612754/2025/10/2025-26-Indiana-Pacers-Media-Guide-web.pdf','professional',2008,31,609,'PDF pp. 294-348','Historical playing statistics in team publication','played_for',NULL,NULL),
  (1503,'Haywoode Workman','haywoode',41,'Indiana Pacers','pacers','https://cdn.nba.com/teams/uploads/sites/1610612754/2025/10/2025-26-Indiana-Pacers-Media-Guide-web.pdf','professional',1991,623,609,'PDF pp. 294-348','Historical playing statistics in team publication','played_for',NULL,NULL),
  (21,'Jrue Holiday','jrue',42,'New Orleans Pelicans','pelicans','https://cdn.nba.com/teams/uploads/sites/1610612740/2025/10/2025-26-Pelicans-Media-Guide-v2.pdf','professional',2009,332,611,'PDF pp. 119-141','Historical playing statistics in team publication','played_for',NULL,NULL),
  (201,'Zion Williamson','injured',42,'New Orleans Pelicans','pelicans','https://cdn.nba.com/teams/uploads/sites/1610612740/2025/10/2025-26-Pelicans-Media-Guide-v2.pdf','professional',2019,377,611,'PDF pp. 119-141','Historical playing statistics in team publication','played_for',NULL,NULL),
  (206,'Eric Bledsoe','bledsoe',42,'New Orleans Pelicans','pelicans','https://cdn.nba.com/teams/uploads/sites/1610612740/2025/10/2025-26-Pelicans-Media-Guide-v2.pdf','professional',2010,30,611,'PDF pp. 119-141','Historical playing statistics in team publication','played_for',NULL,NULL),
  (324,'Desmond Mason','desmond',42,'New Orleans Pelicans','pelicans','https://cdn.nba.com/teams/uploads/sites/1610612740/2025/10/2025-26-Pelicans-Media-Guide-v2.pdf','professional',2000,515,611,'PDF pp. 119-141','Historical playing statistics in team publication','played_for',NULL,NULL),
  (342,'Robin Lopez','sideshow-bob',42,'New Orleans Pelicans','pelicans','https://cdn.nba.com/teams/uploads/sites/1610612740/2025/10/2025-26-Pelicans-Media-Guide-v2.pdf','professional',2008,612,611,'PDF pp. 119-141','Historical playing statistics in team publication','played_for',NULL,NULL),
  (503,'Anthony Davis','ad',42,'New Orleans Pelicans','pelicans','https://cdn.nba.com/teams/uploads/sites/1610612740/2025/10/2025-26-Pelicans-Media-Guide-v2.pdf','professional',2012,339,611,'PDF pp. 119-141','Historical playing statistics in team publication','played_for',NULL,NULL),
  (630,'Julius Randle','orange-julius',42,'New Orleans Pelicans','pelicans','https://cdn.nba.com/teams/uploads/sites/1610612740/2025/10/2025-26-Pelicans-Media-Guide-v2.pdf','professional',2014,526,611,'PDF pp. 119-141','Historical playing statistics in team publication','played_for',NULL,NULL),
  (1203,'Chris Paul','cp3',42,'New Orleans Pelicans','pelicans','https://cdn.nba.com/teams/uploads/sites/1610612740/2025/10/2025-26-Pelicans-Media-Guide-v2.pdf','professional',2005,345,611,'PDF pp. 119-141','Historical playing statistics in team publication','played_for',NULL,NULL),
  (5,'Tim Thomas','tim-thomas',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',1997,82,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (10,'Sam Cassell','alien',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',1993,27,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (37,'Kostas Antetokounmpo','kostas-antetokounmpo',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',2018,502,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (41,'Dirk Nowitzki','dirk-nowitzki',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',1998,409,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (44,'Justin Jackson','justin-jackson',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',2017,410,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (77,'Luka Doncic','luka',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',2018,323,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (91,'Dennis Rodman','the-worm',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',1986,514,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (109,'Justin Holiday','justin',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',2012,51,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (110,'Tim Hardaway','utep-two-step',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',1989,574,613,'PDF p. 281, HARDAWAY SR., TIM','Senior Hardaway playing statistics; junior excluded','played_for',NULL,NULL),
  (115,'Vince Carter','vinsanity',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',1998,555,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (125,'Juwan Howard','juwan',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',1994,517,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (142,'Dāvis Bertāns','davis-bertans',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',2011,444,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (209,'Wes Matthews','wes',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',2009,516,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (212,'Fat Lever','fat-lever',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',1982,453,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (306,'Andrew Bogut','andrew-bogut',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',2005,465,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (323,'Sterling Brown','sterling-brown',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',2017,471,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (325,'Chris Gatling','gatling',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',1991,619,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (413,'Steve Nash','nash',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',1996,59,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (415,'Danny Manning','danny-manning',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',1988,546,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (424,'Michael Finley','fin-dawg',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',1995,40,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (522,'Johnny Newman','johnny',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',1986,558,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (603,'Jason Terry','jason-terry',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',1999,492,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (705,'Jason Kidd','j-kidd',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',1994,46,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (803,'Shawn Respert','shawn-respert',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',1995,497,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (1003,'Dale Ellis','dale',43,'Dallas Mavericks','fire-nico','https://cdn.nba.com/teams/uploads/sites/1610612742/2025/10/Mavericks_Media_Guide_2025_26.pdf','professional',1983,625,613,'PDF pp. 257-310','Historical playing statistics in team publication','played_for',NULL,NULL),
  (5,'Tim Thomas','tim-thomas',44,'Chicago Bulls','the-jordanaires','https://chibullsdigital.com/mediaGuide/2022_ChicagoBulls_MG_NBA_HI.pdf','professional',1997,82,628,'PDF pp. 409-436','Historical playing statistics in team publication','played_for',NULL,NULL),
  (7,'Toni Kukoč','toni',44,'Chicago Bulls','the-jordanaires','https://chibullsdigital.com/mediaGuide/2022_ChicagoBulls_MG_NBA_HI.pdf','professional',1993,85,628,'PDF pp. 409-436','Historical playing statistics in team publication','played_for',NULL,NULL),
  (9,'Bobby Portis','bobby',44,'Chicago Bulls','the-jordanaires','https://chibullsdigital.com/mediaGuide/2022_ChicagoBulls_MG_NBA_HI.pdf','professional',2015,99,628,'PDF pp. 409-436','Historical playing statistics in team publication','played_for',NULL,NULL),
  (23,'Michael Jordan','mike',44,'Chicago Bulls','the-jordanaires','https://chibullsdigital.com/mediaGuide/2022_ChicagoBulls_MG_NBA_HI.pdf','professional',1984,57,628,'PDF pp. 409-436','Historical playing statistics in team publication','played_for',NULL,NULL),
  (91,'Dennis Rodman','the-worm',44,'Chicago Bulls','the-jordanaires','https://chibullsdigital.com/mediaGuide/2022_ChicagoBulls_MG_NBA_HI.pdf','professional',1986,514,628,'PDF pp. 409-436','Historical playing statistics in team publication','played_for',NULL,NULL),
  (103,'Dwyane Wade','flash',44,'Chicago Bulls','the-jordanaires','https://chibullsdigital.com/mediaGuide/2022_ChicagoBulls_MG_NBA_HI.pdf','professional',2003,41,628,'PDF pp. 409-436','Historical playing statistics in team publication','played_for',NULL,NULL),
  (105,'Jalen Rose','jalen',44,'Chicago Bulls','the-jordanaires','https://chibullsdigital.com/mediaGuide/2022_ChicagoBulls_MG_NBA_HI.pdf','professional',1994,557,628,'PDF pp. 409-436','Historical playing statistics in team publication','played_for',NULL,NULL),
  (109,'Justin Holiday','justin',44,'Chicago Bulls','the-jordanaires','https://chibullsdigital.com/mediaGuide/2022_ChicagoBulls_MG_NBA_HI.pdf','professional',2012,51,628,'PDF pp. 409-436','Historical playing statistics in team publication','played_for',NULL,NULL),
  (133,'Scottie Pippen','scottie-pippen',44,'Chicago Bulls','the-jordanaires','https://chibullsdigital.com/mediaGuide/2022_ChicagoBulls_MG_NBA_HI.pdf','professional',1987,443,628,'PDF pp. 409-436','Historical playing statistics in team publication','played_for',NULL,NULL),
  (200,'Robert Parish','robert-parish',44,'Chicago Bulls','the-jordanaires','https://chibullsdigital.com/mediaGuide/2022_ChicagoBulls_MG_NBA_HI.pdf','professional',1976,448,628,'PDF pp. 409-436','Historical playing statistics in team publication','played_for',NULL,NULL),
  (228,'Andrew Lang','andrew-lang',44,'Chicago Bulls','the-jordanaires','https://chibullsdigital.com/mediaGuide/2022_ChicagoBulls_MG_NBA_HI.pdf','professional',1988,456,628,'PDF pp. 409-436','Historical playing statistics in team publication','played_for',NULL,NULL),
  (331,'Goran Dragić','goran',44,'Chicago Bulls','the-jordanaires','https://www.nba.com/bulls/news/bulls-waive-dragic','professional',2008,576,628,'','51 Bulls appearances','played_for',NULL,NULL),
  (342,'Robin Lopez','sideshow-bob',44,'Chicago Bulls','the-jordanaires','https://chibullsdigital.com/mediaGuide/2022_ChicagoBulls_MG_NBA_HI.pdf','professional',2008,612,628,'PDF pp. 409-436','Historical playing statistics in team publication','played_for',NULL,NULL),
  (344,'Patrick Williams','p-funk-fsu',44,'Chicago Bulls','the-jordanaires','https://chibullsdigital.com/mediaGuide/2022_ChicagoBulls_MG_NBA_HI.pdf','professional',2020,535,628,'PDF pp. 409-436','Historical playing statistics in team publication','played_for',NULL,NULL),
  (412,'Jabari Parker','jabari',44,'Chicago Bulls','the-jordanaires','https://chibullsdigital.com/mediaGuide/2022_ChicagoBulls_MG_NBA_HI.pdf','professional',2014,292,628,'PDF pp. 409-436','Historical playing statistics in team publication','played_for',NULL,NULL),
  (417,'Pau Gasol','pau',44,'Chicago Bulls','the-jordanaires','https://chibullsdigital.com/mediaGuide/2022_ChicagoBulls_MG_NBA_HI.pdf','professional',2001,512,628,'PDF pp. 409-436','Historical playing statistics in team publication','played_for',NULL,NULL),
  (608,'Joe Smith','joe-smith',44,'Chicago Bulls','the-jordanaires','https://chibullsdigital.com/mediaGuide/2022_ChicagoBulls_MG_NBA_HI.pdf','professional',1995,282,628,'PDF pp. 409-436','Historical playing statistics in team publication','played_for',NULL,NULL),
  (613,'Joakim Noah','joakim',44,'Chicago Bulls','the-jordanaires','https://chibullsdigital.com/mediaGuide/2022_ChicagoBulls_MG_NBA_HI.pdf','professional',2007,630,628,'PDF pp. 409-436','Historical playing statistics in team publication','played_for',NULL,NULL),
  (622,'Jimmy Butler','playoff-jimmy',44,'Chicago Bulls','the-jordanaires','https://chibullsdigital.com/mediaGuide/2022_ChicagoBulls_MG_NBA_HI.pdf','professional',2012,371,628,'PDF pp. 409-436','Historical playing statistics in team publication','played_for',NULL,NULL),
  (811,'Lindsey Hunter','lindsey',44,'Chicago Bulls','the-jordanaires','https://chibullsdigital.com/mediaGuide/2022_ChicagoBulls_MG_NBA_HI.pdf','professional',1993,513,628,'PDF pp. 409-436','Historical playing statistics in team publication','played_for',NULL,NULL),
  (23,'Michael Jordan','mike',45,'North Carolina Tar Heels','tar-heels','https://goheels.com/documents/download/2026/11/23/2026-27mediaguide_web.pdf','college',1984,57,629,'PDF pp. 127-154','University playing history and season statistics; exclude opponent references','played_for',NULL,NULL),
  (44,'Justin Jackson','justin-jackson',45,'North Carolina Tar Heels','tar-heels','https://goheels.com/documents/download/2026/11/23/2026-27mediaguide_web.pdf','college',2017,410,629,'PDF pp. 127-154','University playing history and season statistics; exclude opponent references','played_for',NULL,NULL),
  (115,'Vince Carter','vinsanity',45,'North Carolina Tar Heels','tar-heels','https://goheels.com/documents/download/2026/11/23/2026-27mediaguide_web.pdf','college',1998,555,629,'PDF pp. 127-154','University playing history and season statistics; exclude opponent references','played_for',NULL,NULL),
  (135,'Pete Nance','pete-nance',45,'North Carolina Tar Heels','tar-heels','https://goheels.com/documents/download/2026/11/23/2026-27mediaguide_web.pdf','college',2024,604,629,'PDF pp. 127-154','University playing history and season statistics; exclude opponent references','played_for',NULL,NULL),
  (150,'Cole Anthony','cole',45,'North Carolina Tar Heels','tar-heels','https://goheels.com/documents/download/2026/11/23/2026-27mediaguide_web.pdf','college',2020,504,629,'PDF pp. 127-154','University playing history and season statistics; exclude opponent references','played_for',NULL,NULL),
  (231,'John Henson','whitefish-bay',45,'North Carolina Tar Heels','tar-heels','https://goheels.com/documents/download/2026/11/23/2026-27mediaguide_web.pdf','college',2012,534,629,'PDF pp. 127-154','University playing history and season statistics; exclude opponent references','played_for',NULL,NULL),
  (432,'Shaquille O''Neal','diesel',46,'LSU Tigers','lsu-tigers','https://static.lsusports.net/assets/docs/mb/pdf/24guide.pdf','college',1992,347,631,'PDF pp. 127, 133-137','University career records and retired jerseys','played_for',NULL,NULL),
  (1007,'Pete Maravich','pistol-pete',46,'LSU Tigers','lsu-tigers','https://static.lsusports.net/assets/docs/mb/pdf/24guide.pdf','college',1970,585,631,'PDF pp. 127, 133-137','University career records and retired jerseys','played_for',NULL,NULL),
  (225,'Tony Bennett','tony-bennett',47,'Wisconsin-Green Bay Phoenix','uwgb','https://greenbayphoenix.com/honors/hall-of-fame/tony-bennett/58','college',1992,346,635,'Hall of Fame biography','Phoenix playing-career points and assists; distinguishes player from subsequent coaching career','played_for',NULL,NULL),
  (39,'Wolverine','wolverine',48,'The Avengers','avengers','https://www.marvel.com/teams-and-groups/avengers/in-comics','comics',1974,90,636,'History: team formed after the Raft breakout; Avengers Unity Squad','Logan joins the reformed Avengers and later the Avengers Unity Squad','fictional_team_member','marvel-comics-earth-616','James Howlett (Logan)'),
  (45,'Captain America','americas-ass',48,'The Avengers','avengers','https://www.marvel.com/teams-and-groups/avengers/in-comics','comics',1940,94,636,'Members: Steve Rogers; History: Captain America joins after revival','Steve Rogers accepts Avengers membership and becomes a core member','fictional_team_member','marvel-comics-earth-616','Steve Rogers'),
  (62,'Spider-Man','peter-tingle',48,'The Avengers','avengers','https://www.marvel.com/teams-and-groups/avengers/in-comics','comics',1962,96,636,'History: new Avengers team formed after the Raft breakout','Peter Parker belongs to the Avengers team formed after the Raft breakout','fictional_team_member','marvel-comics-earth-616','Peter Parker'),
  (69,'Deadpool','deadpool',48,'The Avengers','avengers','https://share.marvel.com/comics/discover/1018/rogue','comics',1992,37,636,'Uncanny Avengers (2015) #1 solicitation; corroborated by Marvel Rogue in-comics history','Wade Wilson belongs to the Avengers Unity Squad; an Avengers unit, not a screen-universe or crossover inference','fictional_team_member','marvel-comics-earth-616','Wade Wilson');
DO $endpoints$
DECLARE problems text;
BEGIN
 SELECT string_agg(s.source_slug||' -> '||s.clan_slug, ', ' ORDER BY s.clan_slug,s.source_slug)
 INTO problems
 FROM clan_audit_seed s
 LEFT JOIN dojo.homie h ON h.id=s.homie_id AND h.name=s.homie_name AND h.tag_slug=s.source_slug
 LEFT JOIN dojo.clan c ON c.id=s.clan_id AND c.name=s.clan_name AND c.slug=s.clan_slug
 LEFT JOIN dojo.tags src ON src.slug=s.source_slug
 LEFT JOIN dojo.tags dst ON dst.slug=s.clan_slug
 WHERE h.id IS NULL OR c.id IS NULL OR src.id IS NULL OR dst.id IS NULL
 OR EXISTS(SELECT 1 FROM dojo.tag_relation a
  WHERE a.source_tag_id IN (src.id,dst.id) AND a.relation_type='alias_of')
 OR h.drafted IS DISTINCT FROM s.drafted
 OR src.id IS DISTINCT FROM s.source_tag_id OR dst.id IS DISTINCT FROM s.target_tag_id
 OR (SELECT count(*) FROM dojo.homie hh WHERE hh.tag_slug=s.source_slug)<>1
 OR src.href IS DISTINCT FROM '/cardattack/homies/'||s.source_slug
 OR src.href_kind IS DISTINCT FROM 'homie'
 OR src.meta#>>'{identity,kind}' IS DISTINCT FROM 'person'
 OR src.meta#>>'{identity,contexts,cardattack,role}' IS DISTINCT FROM 'homie'
 OR src.meta#>>'{identity,contexts,cardattack,href}' IS DISTINCT FROM '/cardattack/homies/'||s.source_slug
 OR src.meta#>>'{homie_sync,retired}'='true'
 OR (src.meta#>>'{homie_sync,homie_id}' IS NOT NULL AND src.meta#>>'{homie_sync,homie_id}'<>s.homie_id::text)
 OR dojo.homie_tag_reserved_reason(src.id) IS NOT NULL
 OR dst.href IS DISTINCT FROM '/cardattack/clans/'||s.clan_slug
 OR dst.href_kind IS DISTINCT FROM 'clan'
 OR dst.meta#>>'{identity,kind}' IS DISTINCT FROM 'group'
 OR dst.meta#>>'{identity,contexts,cardattack,role}' IS DISTINCT FROM 'clan'
 OR dst.meta#>>'{identity,contexts,cardattack,href}' IS DISTINCT FROM '/cardattack/clans/'||s.clan_slug;
 IF problems IS NOT NULL THEN
  RAISE EXCEPTION '104: missing or changed reviewed endpoint; stop' USING DETAIL=problems;
 END IF;
END;
$endpoints$;
CREATE TEMP TABLE clan_audit_edges_before ON COMMIT DROP AS SELECT * FROM dojo.tag_relation;
CREATE TEMP TABLE clan_audit_tags_before ON COMMIT DROP AS SELECT * FROM dojo.tags;
CREATE TEMP TABLE clan_audit_homies_before ON COMMIT DROP AS SELECT * FROM dojo.homie;
CREATE TEMP TABLE clan_audit_clans_before ON COMMIT DROP AS SELECT * FROM dojo.clan;
INSERT INTO dojo.tag_relation(source_tag_id,target_tag_id,relation_type,meta)
SELECT src.id,dst.id,'member_of',jsonb_build_object(
 'migration','104_refresh_homie_clan_memberships','reviewed_on','2026-11-29',
 'membership_basis',s.basis,'affiliation_scope',s.scope,'evidence_url',s.evidence_url,
 'evidence_location',s.evidence_location,'participation',s.participation) ||
 CASE WHEN s.scope='comics' THEN jsonb_build_object(
  'continuity',s.continuity,'character_identity',s.character_identity) ELSE '{}'::jsonb END
FROM clan_audit_seed s
JOIN dojo.tags src ON src.slug=s.source_slug JOIN dojo.tags dst ON dst.slug=s.clan_slug
ON CONFLICT(source_tag_id,relation_type,target_tag_id) DO NOTHING;
DO $effects$
BEGIN
 IF EXISTS(SELECT 1 FROM clan_audit_seed s
  JOIN dojo.tags src ON src.slug=s.source_slug JOIN dojo.tags dst ON dst.slug=s.clan_slug
  WHERE NOT EXISTS(SELECT 1 FROM dojo.tag_relation r
   WHERE r.source_tag_id=src.id AND r.target_tag_id=dst.id AND r.relation_type='member_of'
    AND r.meta->>'membership_basis'=s.basis
    AND r.meta->>'affiliation_scope'=s.scope
    AND r.meta->>'evidence_url'=s.evidence_url
    AND r.meta->>'evidence_location'=s.evidence_location
    AND r.meta->>'participation'=s.participation
    AND (r.meta->>'continuity') IS NOT DISTINCT FROM s.continuity
    AND (r.meta->>'character_identity') IS NOT DISTINCT FROM s.character_identity)) THEN
  RAISE EXCEPTION '104: reviewed membership/evidence missing; stop';
 END IF;
END;
$effects$;
DO $preservation$
BEGIN
 IF EXISTS(SELECT 1 FROM clan_audit_edges_before b LEFT JOIN dojo.tag_relation r ON r.id=b.id
  WHERE to_jsonb(b) IS DISTINCT FROM to_jsonb(r))
 OR EXISTS(SELECT * FROM clan_audit_tags_before EXCEPT SELECT * FROM dojo.tags)
 OR EXISTS(SELECT * FROM dojo.tags EXCEPT SELECT * FROM clan_audit_tags_before)
 OR EXISTS(SELECT * FROM clan_audit_homies_before EXCEPT SELECT * FROM dojo.homie)
 OR EXISTS(SELECT * FROM dojo.homie EXCEPT SELECT * FROM clan_audit_homies_before)
 OR EXISTS(SELECT * FROM clan_audit_clans_before EXCEPT SELECT * FROM dojo.clan)
 OR EXISTS(SELECT * FROM dojo.clan EXCEPT SELECT * FROM clan_audit_clans_before) THEN
  RAISE EXCEPTION '104: existing rows or metadata changed; rollback';
 END IF;
 IF EXISTS(SELECT 1 FROM dojo.tag_relation r
  WHERE NOT EXISTS(SELECT 1 FROM clan_audit_edges_before b WHERE b.id=r.id)
  AND NOT EXISTS(SELECT 1 FROM clan_audit_seed s
   JOIN dojo.tags src ON src.slug=s.source_slug JOIN dojo.tags dst ON dst.slug=s.clan_slug
   WHERE r.source_tag_id=src.id AND r.target_tag_id=dst.id AND r.relation_type='member_of'
   AND r.meta=(jsonb_build_object('migration','104_refresh_homie_clan_memberships',
    'reviewed_on','2026-11-29','membership_basis',s.basis,
    'affiliation_scope',s.scope,'evidence_url',s.evidence_url,
 'evidence_location',s.evidence_location,'participation',s.participation) ||
 CASE WHEN s.scope='comics' THEN jsonb_build_object(
  'continuity',s.continuity,'character_identity',s.character_identity) ELSE '{}'::jsonb END))) THEN
  RAISE EXCEPTION '104: unexpected inserted relationship; rollback';
 END IF;
END;
$preservation$;
COMMIT;
