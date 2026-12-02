/**
 * Short guides to the main openings: the idea behind them, what each side is aiming for and
 * the usual traps. A position uses the most specific guide whose name starts its opening name,
 * so "Sicilian Defense: Najdorf Variation, English Attack" gets the Najdorf guide.
 */
export interface OpeningGuide {
  names: string[] // Opening names (from the Lichess dataset) this guide covers, with their lines
  idea: string
  white: string[] // What White is aiming for
  black: string[] // What Black is aiming for
  watchOut: string[]
}

export const OPENING_GUIDES: OpeningGuide[] = [
  // ---- 1. e4 e5 ----
  {
    names: ["King's Pawn Game"],
    idea: 'The oldest start in chess: both sides put a pawn in the center, free their bishop and queen, and race to develop.',
    white: [
      'Develop knights before bishops and castle quickly.',
      'Aim to play d4 when it is safe, to own the center.',
    ],
    black: [
      'Defend e5 with a piece (usually ...Nc6) rather than with pawns.',
      'Match White move for move in development, then look for ...d5.',
    ],
    watchOut: [
      'f7 and f2 are only defended by the king: early Bc4 with Qh5 or Qf3 aims there.',
      'Bringing the queen out early lets the opponent develop with tempo against it.',
    ],
  },
  {
    names: ['Italian Game'],
    idea: 'White develops the bishop to c4, aiming straight at f7, and prepares c3 and d4 to build a full center, or plays slowly with d3.',
    white: [
      'Prepare d4 with c3 (Giuoco Piano), or play d3, Re1 and Nbd2-f1-g3 for a slow kingside build-up.',
      'Keep the bishop on the a2-g8 diagonal, retreating to b3 or a2 if ...Na5 or ...d5 comes.',
    ],
    black: [
      'Put the bishop on c5 or e7, castle and challenge the center with ...d6 or ...d5.',
      'Keep the c5 bishop out of reach of b4 and d4 with ...a6 and ...Ba7.',
    ],
    watchOut: [
      'Opening the center with d4 while Black has not castled can be dangerous for Black.',
      'In the slow lines, a premature ...Bg4 often runs into h3 and g4.',
    ],
  },
  {
    names: ['Italian Game: Two Knights Defense'],
    idea: 'Black ignores the threat to f7 and counterattacks e4 with ...Nf6. The play becomes sharp very quickly.',
    white: [
      '4.Ng5 attacks f7 again: after 4...d5 5.exd5, Black has to give a pawn.',
      'Or 4.d4 and 4.d3 for open, tactical play without committing the knight.',
    ],
    black: [
      'After 4.Ng5 d5 5.exd5, play 5...Na5: the knight hits the c4 bishop and Black gets fast development for the pawn.',
      'The Traxler (4...Bc5) is a risky counter-sacrifice for experienced players only.',
    ],
    watchOut: [
      '5...Nxd5? allows the Fried Liver: 6.Nxf7 Kxf7 7.Qf3+ with a strong attack on the exposed king.',
      'After 4.Ng5, White falls behind in development if the f7 attack does not work.',
    ],
  },
  {
    names: ['Italian Game: Evans Gambit'],
    idea: 'White gives the b-pawn with 4.b4 to gain time: after ...Bxb4, c3 and d4 follow with a quick center and open lines.',
    white: [
      'Use the tempo on the bishop to play c3, d4 and castle, then attack f7 and the uncastled king.',
      'Lines like Qb3 and Ba3 stop Black from castling comfortably.',
    ],
    black: [
      'Take the pawn and return it at the right moment with ...d6 or ...d5 to finish developing.',
      'Declining with 4...Bb6 is a calm alternative.',
    ],
    watchOut: [
      'Greedily holding every pawn leaves Black far behind in development.',
      'White must not just push pieces forward: without a real attack the pawn is simply lost.',
    ],
  },
  {
    names: ['Ruy Lopez'],
    idea: 'White pins down the defender of e5 with Bb5 and builds slow, long-term pressure on the center. One of the deepest openings in chess.',
    white: [
      'Castle, play c3, h3 and d4 for an ideal center, then reroute the b1 knight via d2 and f1 to g3.',
      'Keep the bishop on the a4-e8 and then b3-f7 diagonals.',
    ],
    black: [
      'Ask the bishop with ...a6 and ...b5, develop with ...Be7 and ...d6 and keep e5 solid.',
      'Typical plans: ...Na5 and ...c5 (Chigorin), ...Nb8-d7 (Breyer) or the ...d5 break.',
    ],
    watchOut: [
      'Bxc6 then Nxe5 does not win a pawn yet: ...Qd4 or ...Qg5 gets it back.',
      'Noah’s Ark trap: if White plays d4 too early, ...exd4, ...c5 and ...c4 can trap the bishop on b3.',
    ],
  },
  {
    names: ['Ruy Lopez: Berlin Defense'],
    idea: 'With 3...Nf6, Black chooses solidity. After 4.O-O Nxe4 5.d4 Nd6 6.Bxc6 dxc6 7.dxe5 Nf5 8.Qxd8+ Kxd8, the queens are gone.',
    white: [
      'In the Berlin endgame, use the kingside pawn majority and the e5 pawn to cramp Black.',
      'Avoid the endgame with 4.d3 for a slower game with more pieces.',
    ],
    black: [
      'Use the bishop pair, bring the king to c7 or e8, and blockade the kingside majority.',
      'Black has no weaknesses: being patient is enough to hold.',
    ],
    watchOut: [
      'Black cannot castle in the endgame line, so the rooks need time to connect.',
      'White has little to attack: the endgame is solid but hard to win.',
    ],
  },
  {
    names: ['Ruy Lopez: Marshall Attack'],
    idea: 'After 7...O-O 8.c3, Black gives a pawn with 8...d5 for a lasting attack against White’s king.',
    white: [
      'Take the pawn, defend with g3, Re1 and d4, and finish developing the queenside.',
      'Trading pieces neutralizes the attack and leaves White a pawn up.',
    ],
    black: [
      'Bring the queen to h3, the bishops to d6 and g4 and the rooks to the e-file.',
      'Keep the initiative: if the attack stops, the pawn is just missing.',
    ],
    watchOut: [
      'White has to know the theory: a single slow move can lose on the spot.',
      'White can avoid the whole line with 8.a4 or 8.h3 instead of 8.c3.',
    ],
  },
  {
    names: ['Scotch Game'],
    idea: 'White opens the center at once with 3.d4. After 3...exd4 4.Nxd4, the knight sits in the center and the game is open from the start.',
    white: [
      'Use the open lines and the e4 pawn for space; in the 4...Nf6 lines, 5.Nxc6 bxc6 6.e5 drives the knight away.',
      'Develop quickly and keep the d4 knight well placed.',
    ],
    black: [
      'Hit the d4 knight with 4...Bc5 or put pressure on e4 with 4...Nf6.',
      'Doubled c-pawns after Nxc6 bxc6 are fine: they control d5 and the b-file opens.',
    ],
    watchOut: [
      '4...Qh4 grabs e4 but brings the queen out early: White gets quick development.',
      'Black should not leave the c5 bishop without protection when Nxc6 comes with a discovered attack.',
    ],
  },
  {
    names: ['Four Knights Game'],
    idea: 'Both sides develop both knights first. Calm and symmetrical, with play depending on the next bishop move.',
    white: [
      'The Spanish Four Knights (4.Bb5) gives slight pressure on e5 with no risk.',
      '4.d4 (Scotch Four Knights) leads to more open play.',
    ],
    black: [
      'After 4.Bb5, 4...Nd4 (Rubinstein) is an active way to equalize.',
      'Copying White too long can get Black into trouble once White breaks the symmetry.',
    ],
    watchOut: [
      'In symmetrical positions, the side to move dictates play: move order matters.',
      'Pins on the knights with Bg5 or ...Bg4 can become very strong.',
    ],
  },
  {
    names: ["Petrov's Defense"],
    idea: 'Black answers 2.Nf3 with a counterattack on e4 (2...Nf6) instead of defending e5. Very solid and drawish at top level.',
    white: [
      'After 3.Nxe5 d6 4.Nf3 Nxe4 5.d4, aim for a small lasting edge in development.',
      '3.d4 is a way to keep more tension.',
    ],
    black: [
      'Keep the e4 knight supported with ...d5 and ...Bd6, castle and mirror White’s setup.',
      'Equal, symmetrical structures are the goal.',
    ],
    watchOut: [
      'Never copy with 3...Nxe4?: 4.Qe2 and after 4...Nf6?? 5.Nc6+ wins the queen with a discovered check.',
      'After 3.Nxe5, 3...d6 must come first to drive the knight back.',
    ],
  },
  {
    names: ['Philidor Defense'],
    idea: 'Black defends e5 with 2...d6. Solid but passive: Black keeps a strong point on e5 and develops behind it.',
    white: [
      'Take space with d4, develop and aim the bishop at f7.',
      'Black is cramped: avoid releasing the tension too early.',
    ],
    black: [
      'The Hanham setup (...Nd7, ...Ngf6, ...Be7, ...c6) keeps the e5 strongpoint.',
      'Counterplay comes later with ...b5 or ...exd4 and ...Re8.',
    ],
    watchOut: [
      'Early ...Nd7 setups allow tricks on f7: after Bc4, Ng5 and Bxf7+ can come quickly.',
      'Black’s position is safe but often lacks space for its pieces.',
    ],
  },
  {
    names: ["King's Gambit"],
    idea: 'White gives the f-pawn (2.f4) to remove e5, open the f-file against f7 and build a center with d4.',
    white: [
      'Develop quickly with Nf3, Bc4 and O-O, then attack f7 down the half-open f-file.',
      'After ...exf4, playing d4 and taking back f4 regains the pawn with a big center.',
    ],
    black: [
      'Accept the pawn and hold it with ...g5, or return it with ...d5 for quick development.',
      'Declining with 2...Bc5 stops White from castling short.',
    ],
    watchOut: [
      'White’s king is exposed: ...Qh4+ ideas appear when g3 is weak.',
      'Black’s ...g5 pawn chain can be undermined with h4.',
    ],
  },
  {
    names: ['Vienna Game'],
    idea: '2.Nc3 develops and prepares f4, a safer version of the King’s Gambit.',
    white: [
      'Play f4 (Vienna Gambit), or Bc4 and Qh5 lines aiming at f7.',
      'A slower plan with g3 and Bg2 is also possible.',
    ],
    black: [
      'Answer with ...Nf6 and the ...d5 break: it frees Black’s game in the gambit lines.',
      '2...Nc6 and 2...Bc5 are solid alternatives.',
    ],
    watchOut: [
      'Bc4 and Qh5 attack f7 quickly: Black must defend precisely.',
      'After f4, the e1-h4 diagonal to White’s king is weakened.',
    ],
  },

  // ---- 1. e4, other answers ----
  {
    names: ['Sicilian Defense'],
    idea: 'With 1...c5, Black fights for d4 from the side. After an exchange on d4, Black gets a central pawn majority and the half-open c-file; White gets faster development and attacking chances.',
    white: [
      'In the Open Sicilian (Nf3 and d4), develop fast, often castle long and attack the king.',
      'Anti-Sicilians (c3, Nc3 with f4, Bb5) avoid the main theory.',
    ],
    black: [
      'Use the c-file, the ...d5 or ...b5 breaks and the extra central pawn.',
      'Keep the king safe: White’s attack often comes first.',
    ],
    watchOut: [
      'Opposite-side castling races are common: every tempo counts.',
      'The d5 square is a classic weak point when Black plays ...e5.',
    ],
  },
  {
    names: ['Sicilian Defense: Najdorf Variation'],
    idea: '5...a6 stops pieces from coming to b5 and prepares ...e5 or ...e6 with ...b5. The most popular and theory-heavy line of the Sicilian.',
    white: [
      'English Attack: Be3, f3, Qd2, O-O-O and g4-g5 against Black’s king.',
      '6.Bg5 and 6.Be2 are other main options.',
    ],
    black: [
      'Expand on the queenside with ...b5, ...Bb7 and ...Rc8.',
      'With ...e5, accept a hole on d5 to get space and active pieces.',
    ],
    watchOut: [
      'After ...e5, a white knight or bishop settling on d5 can dominate.',
      'The 6.Bg5 lines (Poisoned Pawn with ...Qb6xb2) need precise preparation.',
    ],
  },
  {
    names: ['Sicilian Defense: Dragon Variation'],
    idea: 'Black fianchettoes the bishop on g7, where it aims down the long diagonal at White’s queenside. Very sharp.',
    white: [
      'Yugoslav Attack: Be3, f3, Qd2, O-O-O, then h4-h5 to open the h-file and Bh6 to trade the dragon bishop.',
      'Open lines toward the king before Black’s queenside attack arrives.',
    ],
    black: [
      'Attack on the queenside with ...Rc8, ...Ne5-c4 and ...b5.',
      'The exchange sacrifice ...Rxc3 is a key resource to break White’s king cover.',
    ],
    watchOut: [
      'If the h-file opens and the g7 bishop is traded, Black’s king can be mated quickly.',
      'Black must act fast: a slow plan loses the race.',
    ],
  },
  {
    names: ['Sicilian Defense: Lasker-Pelikan Variation'],
    idea: 'The Sveshnikov (also called Lasker-Pelikan): Black plays ...e5 early and accepts a hole on d5 and a backward d6 pawn in return for activity and the bishop pair.',
    white: [
      'After Nb5, Bg5 and Nd5, fight for the d5 square with pieces.',
      'Play c4 or a4 on the queenside to fix Black’s pawns.',
    ],
    black: [
      'Prepare the ...f5 break to open the kingside and challenge e4.',
      'The bishop pair and active pieces compensate for the weak structure.',
    ],
    watchOut: [
      'A white knight on d5 that cannot be traded is a lasting problem for Black.',
      'White’s a3 knight is offside: bring it back via c2 or c4 quickly.',
    ],
  },
  {
    names: ['Sicilian Defense: Alapin Variation'],
    idea: '2.c3 prepares d4 so that White can take back with a pawn and keep a full center. Avoids the open Sicilian theory.',
    white: [
      'Play d4; if Black exchanges, cxd4 gives a classic center.',
      'Isolated queen’s pawn (IQP) positions are common: play actively on the kingside.',
    ],
    black: [
      'Hit e4 right away with 2...d5 or 2...Nf6.',
      'Against an isolated d-pawn, blockade d5 and trade pieces.',
    ],
    watchOut: [
      'After 2...d5 3.exd5 Qxd5, the queen is exposed but cannot be chased easily.',
      'Black must not let White play d4 with a pawn duo in the center for free.',
    ],
  },
  {
    names: ['Sicilian Defense: Smith-Morra Gambit'],
    idea: 'White gives a pawn with 3.c3 after 2...cxd4 for quick development and open c- and d-files.',
    white: [
      'Develop with Nc3, Nf3, Bc4, O-O, Qe2 and Rd1, then attack d6 and f7.',
      'Nd5 and Nb5 sacrifices are typical tactics.',
    ],
    black: [
      'Accept and develop carefully with ...e6, ...a6, ...Nge7 or ...Nf6.',
      'Declining with 3...Nf6 or 3...d5 is safe too.',
    ],
    watchOut: [
      'A black queen on the c-file or a pinned d-pawn can be hit by Nd5 or Rd1.',
      'If White does not attack, Black is simply a pawn up.',
    ],
  },
  {
    names: ['French Defense'],
    idea: 'Black plays ...e6 and ...d5 for a solid center. The price is the c8 bishop, which stays behind its own pawns.',
    white: [
      'Take space with e5 when possible and attack on the kingside.',
      'Keep the d4 pawn, the base of White’s chain, well protected.',
    ],
    black: [
      'Strike at the base of White’s center with ...c5, and at its head with ...f6.',
      'Find a good square for the c8 bishop, or trade it with ...b6 and ...Ba6.',
    ],
    watchOut: [
      'Black’s light-squared bishop can stay a “bad bishop” for the whole game.',
      'If Black cannot break with ...c5 or ...f6, White’s space advantage grows.',
    ],
  },
  {
    names: ['French Defense: Advance Variation'],
    idea: '3.e5 locks the center at once. The game becomes a fight around White’s d4 pawn.',
    white: [
      'Support d4 with c3 and Nf3, develop with Bd3 or Be2 and castle.',
      'Use the space on the kingside.',
    ],
    black: [
      'Pile up on d4 with ...c5, ...Nc6, ...Qb6 and ...Nge7-f5.',
      'Later, the ...f6 break challenges e5.',
    ],
    watchOut: [
      'Taking b2 with ...Qxb2 can get the queen trapped.',
      'Milner-Barry Gambit: White can give d4 for fast development.',
    ],
  },
  {
    names: ['French Defense: Winawer Variation'],
    idea: 'With 3...Bb4, Black pins the c3 knight. After 4.e5 c5 5.a3 Bxc3+ 6.bxc3, White gets the bishop pair and Black gets a target in White’s doubled pawns.',
    white: [
      'Attack the weakened kingside with Qg4, hitting g7.',
      'Open the position for the bishop pair.',
    ],
    black: [
      'Attack the c3 and a3 pawns with ...Qa5, ...Qc7 and ...Nbc6.',
      'Keep the position closed, where the knights are good.',
    ],
    watchOut: [
      'After Qg4, Black has to choose between giving the g7 pawn and weakening the king.',
      'White’s doubled c-pawns are hard to defend in the long run.',
    ],
  },
  {
    names: ['Caro-Kann Defense'],
    idea: '1...c6 and 2...d5: a solid center like the French, but the c8 bishop gets out before ...e6.',
    white: [
      'Use the extra space, often with h4-h5 to chase the f5 bishop in the Classical.',
      'Lines like the Advance and the Panov lead to more active play.',
    ],
    black: [
      'Develop the light-squared bishop to f5 or g4, then ...e6, ...Nd7 and ...Ngf6.',
      'Aim for a sound structure and an endgame where Black has no weaknesses.',
    ],
    watchOut: [
      'After 4...Nd7 5.Qe2, 5...Ngf6?? allows 6.Nd6 mate.',
      'Black is solid but can become passive if White gains too much space.',
    ],
  },
  {
    names: ['Caro-Kann Defense: Advance Variation'],
    idea: '3.e5 gains space. Black develops the bishop to f5 before ...e6, then attacks the center with ...c5.',
    white: ['Calm setup: Nf3, Be2 and O-O.', 'Aggressive plans: g4 and h4 to chase the f5 bishop.'],
    black: [
      'Get the bishop out to f5, play ...e6 and break with ...c5.',
      'Put the knights on e7 and d7 (or c6 after ...c5).',
    ],
    watchOut: [
      'The f5 bishop can be trapped by g4, h4 and h5 if it has no retreat.',
      'The ...c5 break costs a tempo: Black must play it at the right moment.',
    ],
  },
  {
    names: ['Pirc Defense'],
    idea: 'Black lets White build a big center with ...d6, ...Nf6 and ...g6, then attacks it from the side.',
    white: [
      'Austrian Attack (f4) to overrun the center, or Be3, Qd2 and Bh6 to attack the king.',
      'The e4-e5 push can drive the f6 knight away.',
    ],
    black: [
      'Hit the center with ...e5 or ...c5 at the right moment.',
      'The g7 bishop is strong once the center opens.',
    ],
    watchOut: [
      'If Black waits too long, the white pawns can roll forward with e5 and f5.',
      'Trading the g7 bishop with Bh6 weakens Black’s king.',
    ],
  },
  {
    names: ['Modern Defense'],
    idea: '1...g6 first: Black keeps all options open and only later decides how to hit White’s center.',
    white: [
      'Build a broad center with d4, e4 and sometimes c4 or f4.',
      'Develop normally: a big center with natural moves is the best answer.',
    ],
    black: [
      'Hit the center with ...c5, ...e5 or ...d6 and ...Nd7 setups.',
      'Stay flexible and use the long diagonal.',
    ],
    watchOut: [
      'Black is cramped: missing the right moment for a break leaves the pieces with no squares.',
    ],
  },
  {
    names: ['Alekhine Defense'],
    idea: '1...Nf6 tempts White’s pawns forward, so that Black can attack them later.',
    white: [
      'Modern (4.Nf3): develop calmly with a big center and a space edge.',
      'Four Pawns Attack (c4, d4, e5, f4): grab maximum space, at the risk of overextending.',
    ],
    black: [
      'Undermine the center with ...d6, ...dxe5, ...c5 and ...Bg4 against the d4 support.',
      'Play on the overextended pawns once they cannot be defended easily.',
    ],
    watchOut: [
      'The knight can get short of squares: keep an escape route.',
      'If Black’s attack on the center fails, White just has more space.',
    ],
  },
  {
    names: ['Scandinavian Defense'],
    idea: '1...d5 challenges e4 right away. After 2.exd5 Qxd5, the queen comes out early but Black develops fast.',
    white: [
      'Gain time with Nc3 against the queen, then play d4, Nf3 and Bc4 or Bd2.',
      'Push on the queen and the f5 bishop to gain tempi.',
    ],
    black: [
      'Put the queen on a5 or d6, develop the bishop to f5 or g4 and play ...c6, ...e6 and ...Nf6.',
      '2...Nf6 regains the pawn later without bringing the queen out.',
    ],
    watchOut: [
      'The queen can be chased with tempo or trapped: always keep a retreat.',
      'With the queen on a5, tricks like Bd2 and Nd5 or Nb5 come quickly.',
    ],
  },

  // ---- 1. d4 ----
  {
    names: ["Queen's Pawn Game", 'Indian Defense'],
    idea: '1.d4 starts a slower, more positional game than 1.e4: the d4 pawn is already protected by the queen.',
    white: ['Fight for e4 with c4, Nc3 and f3, or play a system like the London or the Colle.'],
    black: [
      'Control e4 and d5 with pawns or pieces, then free the position with ...c5, ...e5 or ...d5.',
    ],
    watchOut: ['Central breaks decide these openings: play them at the right moment.'],
  },
  {
    names: ['London System', "Queen's Pawn Game: London System", 'Indian Defense: London System'],
    idea: 'White sets up a solid pyramid with Bf4, e3, c3, Nf3, Bd3 and Nbd2, almost regardless of what Black does.',
    white: [
      'Aim for a knight on e5, then a kingside attack with Qf3 or Qh5 and g4.',
      'Keep the f4 bishop: retreat to g3 if Black plays ...Bd6.',
    ],
    black: [
      'Hit d4 with ...c5 and b2 with ...Qb6 before White’s queen covers it.',
      'Trade off the f4 bishop with ...Bd6 or ...Nh5.',
    ],
    watchOut: [
      'An early ...Qb6 hitting b2 catches many London players.',
      'White’s plan is predictable: Black equalizes by striking the center early.',
    ],
  },
  {
    names: ["Queen's Gambit"],
    idea: '2.c4 offers a pawn to pull Black’s d-pawn away from the center.',
    white: [
      'Gain central control with Nc3, Nf3 and e4 or e3.',
      'Pressure d5 and use the half-open c-file.',
    ],
    black: [
      'Decline with ...e6 or ...c6 to keep the d5 pawn, or take and give the pawn back while developing.',
    ],
    watchOut: ['It is not a real gambit: after ...dxc4, White usually gets the pawn back.'],
  },
  {
    names: ["Queen's Gambit Declined"],
    idea: 'Black keeps the center with 2...e6. Very solid; the cost is a c8 bishop behind the e6 pawn.',
    white: [
      'Minority attack in the Exchange variation: push b4-b5 against Black’s queenside pawns.',
      'Pin with Bg5 and play on the c-file.',
    ],
    black: [
      'Free the position with ...c5 or ...e5, or with ...dxc4 at the right moment.',
      'Find a role for the c8 bishop: ...b6 and ...Bb7, or ...Bf5 in the Exchange.',
    ],
    watchOut: [
      'Elephant Trap: after ...Nbd7, cxd5 exd5 Nxd5?? loses a piece to ...Nxd5 Bxd8 Bb4+.',
      'Black is solid but passive if the freeing breaks never come.',
    ],
  },
  {
    names: ["Queen's Gambit Accepted"],
    idea: 'Black takes the c4 pawn, gives up the center for a while and uses the time to develop and hit d4 with ...c5.',
    white: [
      'Win the pawn back with e3 and Bxc4, or play e4 for a big center.',
      'Isolated d-pawn positions often follow: attack on the kingside.',
    ],
    black: [
      'Do not hold the pawn: develop with ...Nf6, ...e6, ...c5 and ...a6.',
      'Blockade and trade pieces against an isolated d-pawn.',
    ],
    watchOut: [
      'Holding c4 with ...b5 loses to a4 and Qf3 tricks.',
      'If White gets e4 and e5 for free, Black is pushed back.',
    ],
  },
  {
    names: ['Slav Defense'],
    idea: '2...c6 supports d5 while keeping the c8 bishop free to come out.',
    white: [
      'Play a4 to stop ...b5 after ...dxc4, then win the pawn back.',
      'Use the center with e3 or e4.',
    ],
    black: [
      'Take on c4 and develop with ...Bf5 or ...Bg4, ...e6 and ...Nbd7.',
      'A solid structure with active pieces.',
    ],
    watchOut: [
      'White’s a4 weakens b4: a black knight or bishop can use it.',
      'The ...Bf5 bishop can be hit by Nh4 or Qb3 hitting b7.',
    ],
  },
  {
    names: ['Semi-Slav Defense'],
    idea: '...c6 and ...e6 together form a very solid triangle, while keeping the option of ...dxc4 and ...b5.',
    white: [
      'Choose between quiet lines (e3, Bd3) and very sharp ones (Bg5, the Botvinnik and Moscow).',
      'Push e4 and e5 to gain space when possible.',
    ],
    black: [
      'Meran: ...dxc4, ...b5, ...Bb7 and ...c5 for queenside play.',
      'The ...e5 or ...c5 breaks free the c8 bishop.',
    ],
    watchOut: ['The Botvinnik is one of the sharpest lines in chess: know it before playing it.'],
  },
  {
    names: ['Catalan Opening'],
    idea: 'White combines d4 and c4 with a fianchetto on g2. The bishop presses on the long diagonal against Black’s queenside.',
    white: [
      'Win back the c4 pawn with Qa4 or Qc2 and keep the long diagonal open.',
      'Play on the queenside, where the g2 bishop helps.',
    ],
    black: [
      'Take on c4 and hold it with ...a6 and ...b5, or give it back for easy development.',
      'Free the c8 bishop with ...c5 or ...b6 and ...Bb7.',
    ],
    watchOut: [
      'The b7 pawn and the a8 rook can be hit along the long diagonal.',
      'Holding the pawn too long can cost Black the queenside.',
    ],
  },
  {
    names: ["King's Indian Defense"],
    idea: 'Black lets White build a big center, then attacks it with ...e5 or ...c5. A fighting defense with opposite plans.',
    white: [
      'Classical lines: push d5 and play c5 to break through on the queenside.',
      'Sämisch (f3) and Four Pawns (f4) take more space but weaken the king.',
    ],
    black: [
      'After d5, play ...Ne8, ...f5, ...f4 and ...g5 for a kingside attack (Mar del Plata).',
      'The g7 bishop is a key piece: do not trade it lightly.',
    ],
    watchOut: [
      'A race between White’s queenside attack and Black’s kingside attack: every tempo counts.',
      'If Black’s attack fails, White’s queenside break often wins.',
    ],
  },
  {
    names: ['Nimzo-Indian Defense'],
    idea: '...Bb4 pins the c3 knight and fights for e4. Black often gives the bishop pair to double White’s c-pawns.',
    white: [
      'Avoid the doubled pawns with Qc2 or play e3 (Rubinstein) and fight for the center.',
      'Use the bishop pair once the position opens.',
    ],
    black: [
      'Control e4 with ...b6 and ...Bb7, or ...d5.',
      'Attack the doubled c-pawns with ...c5, ...b6, ...Ba6 and ...Na5.',
    ],
    watchOut: [
      'Keep the position closed after giving the bishop pair.',
      'White’s doubled pawns can become strength in the center if they control key squares.',
    ],
  },
  {
    names: ["Queen's Indian Defense"],
    idea: 'Black fianchettoes on b7 to control e4 and the long diagonal. A solid, flexible system.',
    white: [
      'Fianchetto with g3 to fight the long diagonal, or play a3 (Petrosian) to stop ...Bb4.',
    ],
    black: ['Keep control of e4 and break with ...c5 or ...d5.'],
    watchOut: ['Pins and the e4 square decide the fight: keep watching that square.'],
  },
  {
    names: ['Bogo-Indian Defense'],
    idea: '3...Bb4+ checks to trade off a minor piece and develop quickly.',
    white: ['Block with Bd2 or Nbd2 and keep a slight space edge.'],
    black: ['Trade on d2, then play ...d6 and ...e5, or ...d5.'],
    watchOut: ['The trades make the position calmer: neither side should hope for a fast attack.'],
  },
  {
    names: ['Grünfeld Defense'],
    idea: 'Black lets White build a big center (cxd5 Nxd5 e4 Nxc3 bxc3), then attacks it with ...Bg7, ...c5 and ...Nc6.',
    white: [
      'Keep the center and push d5 when it gains time; Rb1 and Be3 are typical.',
      'Use the center for a kingside attack.',
    ],
    black: [
      'Pressure d4 with the g7 bishop, ...c5, ...Nc6, ...Qa5 and ...Bg4.',
      'Play against the center until it breaks.',
    ],
    watchOut: [
      'If White’s center holds, Black is squeezed. If it breaks, White is lost.',
      'Very theoretical: move order matters a lot.',
    ],
  },
  {
    names: ['Dutch Defense'],
    idea: '1...f5 fights for e4 from the side and prepares a kingside attack, at the cost of weakening Black’s king.',
    white: [
      'Fianchetto with g3, then play for e4 to open the position.',
      'Use the weak e6 square and the e8-h5 diagonal.',
    ],
    black: [
      'Stonewall (...d5, ...e6, ...c6): very solid, with a knight on e4.',
      'Leningrad (...g6): a King’s Indian with ...f5 played early.',
    ],
    watchOut: [
      'The e8-h5 diagonal: Qh5+ and Bg6 tricks come early.',
      'In the Stonewall, e5 is a hole for White’s knight.',
    ],
  },
  {
    names: ['Benoni Defense'],
    idea: 'Black meets d4 with ...c5; after d5, Black gets a queenside majority and White a central one.',
    white: ['Push e4-e5 and use the center; f4 adds force.', 'Restrain ...b5 with a4.'],
    black: [
      'Modern Benoni: ...e6, ...exd5, ...g6, ...Bg7, then ...b5 or ...Re8 with pressure on e4.',
      'Use the queenside majority.',
    ],
    watchOut: [
      'White’s e4-e5 break can come with great force.',
      'Bb5+ ideas can disrupt Black’s development (Taimanov Attack).',
    ],
  },
  {
    names: ['Benko Gambit'],
    idea: 'Black gives a pawn with ...b5 to open the a- and b-files for long-term queenside pressure.',
    white: ['Keep the pawn, consolidate the center and avoid weak squares on the queenside.'],
    black: [
      'Put rooks on a8 and b8, the bishop on g7 and pressure a2 and b2.',
      'This pressure lasts into the endgame.',
    ],
    watchOut: ['If White consolidates and trades the right pieces, Black is just a pawn down.'],
  },
  {
    names: ['Trompowsky Attack'],
    idea: '2.Bg5 threatens to double Black’s pawns with Bxf6, away from the main theory.',
    white: ['Take on f6 if Black allows it, or keep the tension with e3.'],
    black: ['Hit back with ...Ne4, ...c5, ...d5 or ...e6.'],
    watchOut: ['After ...Ne4, the g5 bishop can be harassed with ...h6 and ...g5.'],
  },
  {
    names: ['Englund Gambit'],
    idea: '1...e5?! gives a pawn for tricks. Not sound, but it catches out the unprepared.',
    white: ['Keep the pawn with Nf3 and Bf4, develop and avoid early tricks.'],
    black: ['Typical play: ...Nc6, ...Qe7 and tricks on b2.'],
    watchOut: ['After 2.dxe5 Nc6 3.Nf3 Qe7 4.Bf4?! Qb4+ 5.Bd2 Qxb2 6.Bc3?? Bb4!, Black wins.'],
  },

  // ---- Flank openings ----
  {
    names: ['English Opening'],
    idea: '1.c4 controls d5 from the side. Flexible: it can become a reversed Sicilian or turn into a d4 opening.',
    white: [
      'Fianchetto with g3 and Bg2 and use the long diagonal.',
      'Play on the queenside with b4-b5.',
    ],
    black: [
      '1...e5 (reversed Sicilian) is the most direct answer.',
      'Or ...Nf6 and ...e6 or ...g6, moving to Indian structures.',
    ],
    watchOut: ['With the colors reversed, White has an extra tempo in Sicilian structures.'],
  },
  {
    names: ['Réti Opening', 'Zukertort Opening'],
    idea: '1.Nf3: a hypermodern start that controls the center from the side and keeps every option.',
    white: [
      'Play c4, g3 and b3 to pressure the center from the flanks.',
      'Transposes easily to the English, the Catalan or d4 openings.',
    ],
    black: ['Take the center with ...d5 and ...e5 if White allows it, or mirror the setup.'],
    watchOut: [
      'Flexible setups make transpositions common: know the structures you are aiming for.',
    ],
  },
  {
    names: ["King's Indian Attack"],
    idea: 'White sets up Nf3, g3, Bg2, O-O, d3, Nbd2 and e4, then attacks on the kingside.',
    white: ['Push e5, then h4 and Ng5 for an attack against Black’s king.'],
    black: [
      'Expand on the queenside with ...b5 and ...c4, or break in the center with ...d5 and ...e5.',
    ],
    watchOut: ['White’s kingside attack comes fast against the French and Sicilian setups.'],
  },
  {
    names: ['Bird Opening'],
    idea: '1.f4 controls e5 and prepares a kingside attack: a reversed Dutch.',
    white: ['Play Nf3, e3, b3 and Bb2 aiming at e5.'],
    black: ['From’s Gambit 1...e5 is a direct counter.', 'Setups with ...d5 and ...g6 are solid.'],
    watchOut: ['The e1-h4 diagonal is weak: ...Qh4+ or ...Bg3 tricks are common.'],
  },
]

function covers(guideName: string, opening: string): boolean {
  if (!opening.startsWith(guideName)) return false
  const next = opening[guideName.length]
  return next === undefined || next === ':' || next === ',' || next === ' '
}

/** The most specific guide for an opening name, e.g. the Najdorf guide for the English Attack. */
export function findGuide(openingName: string | null | undefined): OpeningGuide | null {
  if (!openingName) return null
  let best: OpeningGuide | null = null
  let bestLength = -1
  for (const guide of OPENING_GUIDES) {
    for (const name of guide.names) {
      if (name.length > bestLength && covers(name, openingName)) {
        best = guide
        bestLength = name.length
      }
    }
  }
  return best
}
