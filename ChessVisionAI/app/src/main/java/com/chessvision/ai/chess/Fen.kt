package com.chessvision.ai.chess

/**
 * Forsyth–Edwards Notation (FEN) parsing and generation.
 *
 * Example: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
 */
object Fen {

    private const val EMPTY_SQUARE = '.'

    /**
     * Generate a FEN string from a [Board].
     */
    fun encode(board: Board): String {
        val sb = StringBuilder()

        // Piece placement, rank 8 down to 1.
        for (rank in 0 until 8) {
            var emptyCount = 0
            for (file in 0 until 8) {
                val piece = board.get(file, rank)
                if (piece.isEmpty()) {
                    emptyCount++
                } else {
                    if (emptyCount > 0) {
                        sb.append(emptyCount)
                        emptyCount = 0
                    }
                    sb.append(piece.fenChar())
                }
            }
            if (emptyCount > 0) sb.append(emptyCount)
            if (rank < 7) sb.append('/')
        }

        sb.append(' ')
        sb.append(if (board.sideToMove == PieceColor.WHITE) 'w' else 'b')
        sb.append(' ')
        sb.append(board.castlingRights.fenChar())
        sb.append(' ')
        if (board.enPassantSquare == -1) {
            sb.append('-')
        } else {
            sb.append(Board.squareName(board.enPassantSquare))
        }
        sb.append(' ')
        sb.append(board.halfmoveClock)
        sb.append(' ')
        sb.append(board.fullmoveNumber)

        return sb.toString()
    }

    /**
     * Parse a FEN string into a [Board]. Returns null if the FEN is malformed.
     */
    fun decode(fen: String): Board? {
        val parts = fen.trim().split(" ")
        if (parts.size < 4) return null

        val piecePlacement = parts[0]
        val sideToMoveChar = parts[1]
        val castling = parts[2]
        val enPassant = parts[3]

        val squares = Array(64) { Piece.Empty }
        var rank = 0
        var file = 0

        for (c in piecePlacement) {
            when {
                c == '/' -> {
                    if (file != 8) return null
                    rank++
                    file = 0
                    if (rank > 7) return null
                }
                c.isDigit() -> {
                    val emptyCount = c.digitToIntOrNull() ?: return null
                    file += emptyCount
                    if (file > 8) return null
                }
                else -> {
                    val piece = Piece.Empty.fromFenChar(c)
                    if (file > 7) return null
                    squares[Board.squareIndex(file, rank)] = piece
                    file++
                }
            }
        }
        if (rank != 7 || file != 8) return null

        val sideToMove = when (sideToMoveChar) {
            "w" -> PieceColor.WHITE
            "b" -> PieceColor.BLACK
            else -> return null
        }

        var whiteK = false, whiteQ = false, blackK = false, blackQ = false
        for (c in castling) {
            when (c) {
                'K' -> whiteK = true
                'Q' -> whiteQ = true
                'k' -> blackK = true
                'q' -> blackQ = true
                '-' -> {}
                else -> return null
            }
        }

        var enPassantSquare = -1
        if (enPassant != "-") {
            enPassantSquare = Board.indexOfSquare(enPassant)
            if (enPassantSquare == -1) return null
        }

        var halfmove = 0
        var fullmove = 1
        if (parts.size >= 5) {
            halfmove = parts[4].toIntOrNull() ?: return null
        }
        if (parts.size >= 6) {
            fullmove = parts[5].toIntOrNull() ?: return null
        }

        return Board(
            squares = squares,
            sideToMove = sideToMove,
            castlingRights = CastlingRights(whiteK, whiteQ, blackK, blackQ),
            enPassantSquare = enPassantSquare,
            halfmoveClock = halfmove,
            fullmoveNumber = fullmove
        )
    }

    /**
     * Validate that a FEN describes a structurally plausible board (kings present,
     * side to move valid, etc.). Does not verify legality of the position.
     */
    fun isValid(fen: String): Boolean {
        val board = decode(fen) ?: return false
        var whiteKing = false
        var blackKing = false
        for (i in 0 until 64) {
            val p = board.get(i)
            if (p == Piece(PieceColor.WHITE, PieceType.KING)) whiteKing = true
            if (p == Piece(PieceColor.BLACK, PieceType.KING)) blackKing = true
        }
        return whiteKing && blackKing
    }
}
