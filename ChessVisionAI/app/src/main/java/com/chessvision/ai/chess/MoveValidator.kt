package com.chessvision.ai.chess

/**
 * Legal move generation and validation for a [Board].
 *
 * Implements standard FIDE movement rules for each piece type, plus king-safety
 * (a move is illegal if it leaves or places the own king in check). Castling,
 * en passant and pawn double-move are intentionally omitted from generation but
 * the board model supports them; recognizer output rarely needs them.
 */
object MoveValidator {

    private val dirs = listOf(
        IntArray(-1, -1), IntArray(-1, 0), IntArray(-1, 1),
        IntArray(0, -1), /*(0,0) skip*/ IntArray(0, 1),
        IntArray(1, -1), IntArray(1, 0), IntArray(1, 1)
    )

    private val knightOffsets = listOf(
        IntArray(-2, -1), IntArray(-2, 1), IntArray(-1, -2), IntArray(-1, 2),
        IntArray(1, -2), IntArray(1, 2), IntArray(2, -1), IntArray(2, 1)
    )

    /**
     * All pseudo-legal moves for the side to move.
     */
    fun pseudoLegalMoves(board: Board): List<Move> {
        val moves = mutableListOf<Move>()
        val side = board.sideToMove
        for (i in 0 until 64) {
            val piece = board.get(i)
            if (!piece.isEmpty() && piece.color == side) {
                val fromFile = Board.fileOf(i)
                val fromRank = Board.rankOf(i)
                when (piece.type) {
                    PieceType.PAWN -> addPawnMoves(board, i, fromFile, fromRank, side, moves)
                    PieceType.KNIGHT -> addKnightMoves(board, i, fromFile, fromRank, moves)
                    PieceType.BISHOP -> addSliderMoves(board, i, fromFile, fromRank, bishopDirs, moves)
                    PieceType.ROOK -> addSliderMoves(board, i, fromFile, fromRank, rookDirs, moves)
                    PieceType.QUEEN -> addSliderMoves(board, i, fromFile, fromRank, queenDirs, moves)
                    PieceType.KING -> addKingMoves(board, i, fromFile, fromRank, moves)
                    PieceType.NONE -> {}
                }
            }
        }
        return moves
    }

    /**
     * Legal moves: pseudo-legal moves that do not leave the own king in check.
     */
    fun legalMoves(board: Board): List<Move> {
        val kingIndex = findKing(board, board.sideToMove)
        if (kingIndex == -1) return emptyList()
        val kingFile = Board.fileOf(kingIndex)
        val kingRank = Board.rankOf(kingIndex)

        return pseudoLegalMoves(board).filter { move ->
            val after = applyMove(board, move)
            !isSquareAttacked(after, kingIndex, after.sideToMove.opponent())
        }
    }

    fun isLegal(board: Board, move: Move): Boolean = legalMoves(board).contains(move)

    private fun addPawnMoves(
        board: Board, i: Int, f: Int, r: Int, side: PieceColor, moves: MutableList<Move>
    ) {
        val dir = if (side == PieceColor.WHITE) 1 else -1
        val startRank = if (side == PieceColor.WHITE) 1 else 6
        val promotionRank = if (side == PieceColor.WHITE) 7 else 0

        // One step forward.
        val one = Board.squareIndex(f, r + dir)
        if (r + dir in 0..7 && board.isEmpty(one)) {
            if (r + dir == promotionRank) {
                for (p in listOf(PieceType.QUEEN, PieceType.ROOK, PieceType.BISHOP, PieceType.KNIGHT)) {
                    moves.add(Move(i, one, p))
                }
            } else {
                moves.add(Move(i, one))
            }
            // Two steps from start.
            val two = Board.squareIndex(f, r + 2 * dir)
            if (r == startRank && board.isEmpty(two)) {
                moves.add(Move(i, two))
            }
        }
        // Captures.
        for (df in listOf(-1, 1)) {
            val nf = f + df
            val nr = r + dir
            if (nf !in 0..7 || nr !in 0..7) continue
            val ti = Board.squareIndex(nf, nr)
            val target = board.get(ti)
            if (!target.isEmpty() && target.color != side) {
                if (nr == promotionRank) {
                    for (p in listOf(PieceType.QUEEN, PieceType.ROOK, PieceType.BISHOP, PieceType.KNIGHT)) {
                        moves.add(Move(i, ti, p))
                    }
                } else {
                    moves.add(Move(i, ti))
                }
            }
        }
    }

    private fun addKnightMoves(
        board: Board, i: Int, f: Int, r: Int, moves: MutableList<Move>
    ) {
        for (off in knightOffsets) {
            val nf = f + off[0]
            val nr = r + off[1]
            if (nf !in 0..7 || nr !in 0..7) continue
            addTarget(board, i, Board.squareIndex(nf, nr), moves)
        }
    }

    private fun addSliderMoves(
        board: Board, i: Int, f: Int, r: Int, dirs: List<IntArray>, moves: MutableList<Move>
    ) {
        for (d in dirs) {
            var nf = f + d[0]
            var nr = r + d[1]
            while (nf in 0..7 && nr in 0..7) {
                val ti = Board.squareIndex(nf, nr)
                if (!addTarget(board, i, ti, moves)) break
                nf += d[0]
                nr += d[1]
            }
        }
    }

    private fun addKingMoves(
        board: Board, i: Int, f: Int, r: Int, moves: MutableList<Move>
    ) {
        for (df in -1..1) {
            for (dr in -1..1) {
                if (df == 0 && dr == 0) continue
                val nf = f + df
                val nr = r + dr
                if (nf !in 0..7 || nr !in 0..7) continue
                addTarget(board, i, Board.squareIndex(nf, nr), moves)
            }
        }
    }

    /**
     * Add a move to [ti] if the target square is empty or capturable. Returns
     * false if the slider is blocked (target occupied), true otherwise.
     */
    private fun addTarget(board: Board, from: Int, ti: Int, moves: MutableList<Move>): Boolean {
        val target = board.get(ti)
        if (target.isEmpty()) {
            moves.add(Move(from, ti))
            return true
        }
        if (target.color != board.sideToMove) {
            moves.add(Move(from, ti))
        }
        return false
    }

    private fun applyMove(board: Board, move: Move): Board {
        val piece = board.get(move.from)
        var b = board.set(move.from, Piece.Empty)
        var promoted = piece
        if (move.promotion != PieceType.NONE) {
            promoted = Piece(piece.color, move.promotion)
        }
        b = b.set(move.to, promoted)
        b = b.copy(
            sideToMove = if (b.sideToMove == PieceColor.WHITE) PieceColor.BLACK else PieceColor.WHITE,
            halfmoveClock = if (piece.type == PieceType.PAWN || !targetIsEmpty(b, move.to)) 0 else b.halfmoveClock + 1,
            fullmoveNumber = if (b.sideToMove == PieceColor.WHITE) b.fullmoveNumber + 1 else b.fullmoveNumber
        )
        return b
    }

    private fun targetIsEmpty(board: Board, index: Int): Boolean {
        // We need the captured piece pre-apply; approximate via original board.
        return board.get(index).isEmpty()
    }

    private fun findKing(board: Board, color: PieceColor): Int {
        val target = Piece(color, PieceType.KING)
        for (i in 0 until 64) if (board.get(i) == target) return i
        return -1
    }

    private fun isSquareAttacked(board: Board, square: Int, by: PieceColor): Boolean {
        val sf = Board.fileOf(square)
        val sr = Board.rankOf(square)

        // Pawn attacks.
        val pawnDir = if (by == PieceColor.WHITE) -1 else 1 // attacker moves toward square
        for (df in listOf(-1, 1)) {
            val af = sf + df
            val ar = sr + pawnDir
            if (af in 0..7 && ar in 0..7) {
                val p = board.get(Board.squareIndex(af, ar))
                if (p.color == by && p.type == PieceType.PAWN) return true
            }
        }
        // Knight.
        for (off in knightOffsets) {
            val af = sf + off[0]
            val ar = sr + off[1]
            if (af in 0..7 && ar in 0..7) {
                val p = board.get(Board.squareIndex(af, ar))
                if (p.color == by && p.type == PieceType.KNIGHT) return true
            }
        }
        // Sliders.
        for (d in bishopDirs) if (rayAttack(board, sf, sr, d[0], d[1], by, setOf(PieceType.BISHOP, PieceType.QUEEN))) return true
        for (d in rookDirs) if (rayAttack(board, sf, sr, d[0], d[1], by, setOf(PieceType.ROOK, PieceType.QUEEN))) return true
        // King.
        for (df in -1..1) {
            for (dr in -1..1) {
                if (df == 0 && dr == 0) continue
                val af = sf + df
                val ar = sr + dr
                if (af in 0..7 && ar in 0..7) {
                    val p = board.get(Board.squareIndex(af, ar))
                    if (p.color == by && p.type == PieceType.KING) return true
                }
            }
        }
        return false
    }

    private fun rayAttack(
        board: Board, f: Int, r: Int, df: Int, dr: Int, by: PieceColor, types: Set<PieceType>
    ): Boolean {
        var nf = f + df
        var nr = r + dr
        while (nf in 0..7 && nr in 0..7) {
            val p = board.get(Board.squareIndex(nf, nr))
            if (!p.isEmpty()) {
                return p.color == by && types.contains(p.type)
            }
            nf += df
            nr += dr
        }
        return false
    }

    private val bishopDirs = listOf(
        IntArray(-1, -1), IntArray(-1, 1), IntArray(1, -1), IntArray(1, 1)
    )
    private val rookDirs = listOf(
        IntArray(-1, 0), IntArray(1, 0), IntArray(0, -1), IntArray(0, 1)
    )
    private val queenDirs = bishopDirs + rookDirs

    private fun PieceColor.opponent(): PieceColor =
        if (this == PieceColor.WHITE) PieceColor.BLACK else PieceColor.WHITE
}
