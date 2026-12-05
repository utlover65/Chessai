package com.chessvision.ai.chess

/**
 * A chess piece with color and type.
 */
enum class PieceColor(val fenChar: Char) {
    WHITE('W'), BLACK('B'), NONE(' ')
}

/**
 * The type of a chess piece.
 */
enum class PieceType(val fenChar: Char) {
    PAWN('P'), KNIGHT('N'), BISHOP('B'), ROOK('R'), QUEEN('Q'), KING('K'), NONE(' ')
}

/**
 * A single chess piece. NONE represents an empty square.
 */
data class Piece(
    val color: PieceColor = PieceColor.NONE,
    val type: PieceType = PieceType.NONE
) {
    companion object {
        val Empty = Piece(PieceColor.NONE, PieceType.NONE)
    }

    fun isEmpty(): Boolean = type == PieceType.NONE || color == PieceColor.NONE

    fun isWhite(): Boolean = color == PieceColor.WHITE && !isEmpty()

    fun isBlack(): Boolean = color == PieceColor.BLACK && !isEmpty()

    /**
     * Standard FEN character for this piece (uppercase = white, lowercase = black).
     */
    fun fenChar(): Char {
        if (isEmpty()) return ' '
        val base = type.fenChar
        return if (color == PieceColor.WHITE) base else base.lowercaseChar()
    }

    override fun toString(): String {
        if (isEmpty()) return "·"
        return fenChar().toString()
    }

    /**
     * Map a FEN character to a [Piece].
     */
    fun fromFenChar(c: Char): Piece {
        return when (c) {
            'P' -> Piece(PieceColor.WHITE, PieceType.PAWN)
            'N' -> Piece(PieceColor.WHITE, PieceType.KNIGHT)
            'B' -> Piece(PieceColor.WHITE, PieceType.BISHOP)
            'R' -> Piece(PieceColor.WHITE, PieceType.ROOK)
            'Q' -> Piece(PieceColor.WHITE, PieceType.QUEEN)
            'K' -> Piece(PieceColor.WHITE, PieceType.KING)
            'p' -> Piece(PieceColor.BLACK, PieceType.PAWN)
            'n' -> Piece(PieceColor.BLACK, PieceType.KNIGHT)
            'b' -> Piece(PieceColor.BLACK, PieceType.BISHOP)
            'r' -> Piece(PieceColor.BLACK, PieceType.ROOK)
            'q' -> Piece(PieceColor.BLACK, PieceType.QUEEN)
            'k' -> Piece(PieceColor.BLACK, PieceType.KING)
            '.' , ' ', '1'..'8' -> Piece.Empty
            else -> Piece.Empty
        }
    }
}

/**
 * All 13 recognition classes (empty + 12 pieces), matching the ONNX model output.
 */
enum class RecognitionClass(val index: Int, val piece: Piece, val label: String) {
    EMPTY(0, Piece.Empty, "empty"),
    WHITE_PAWN(1, Piece(PieceColor.WHITE, PieceType.PAWN), "white_pawn"),
    WHITE_KNIGHT(2, Piece(PieceColor.WHITE, PieceType.KNIGHT), "white_knight"),
    WHITE_BISHOP(3, Piece(PieceColor.WHITE, PieceType.BISHOP), "white_bishop"),
    WHITE_ROOK(4, Piece(PieceColor.WHITE, PieceType.ROOK), "white_rook"),
    WHITE_QUEEN(5, Piece(PieceColor.WHITE, PieceType.QUEEN), "white_queen"),
    WHITE_KING(6, Piece(PieceColor.WHITE, PieceType.KING), "white_king"),
    BLACK_PAWN(7, Piece(PieceColor.BLACK, PieceType.PAWN), "black_pawn"),
    BLACK_KNIGHT(8, Piece(PieceColor.BLACK, PieceType.KNIGHT), "black_knight"),
    BLACK_BISHOP(9, Piece(PieceColor.BLACK, PieceType.BISHOP), "black_bishop"),
    BLACK_ROOK(10, Piece(PieceColor.BLACK, PieceType.ROOK), "black_rook"),
    BLACK_QUEEN(11, Piece(PieceColor.BLACK, PieceType.QUEEN), "black_queen"),
    BLACK_KING(12, Piece(PieceColor.BLACK, PieceType.KING), "black_king");

    companion object {
        fun fromIndex(index: Int): RecognitionClass =
            values().firstOrNull { it.index == index } ?: EMPTY

        fun fromPiece(piece: Piece): RecognitionClass =
            values().firstOrNull { it.piece == piece } ?: EMPTY
    }
}
