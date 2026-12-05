package com.chessvision.ai.chess

/**
 * An 8x8 chess board. Squares are indexed 0..63 (a8=0, h8=7, a1=56, h1=63).
 * Supports piece placement, FEN export, square access by file/rank or index,
 * and board rotation (180 degrees).
 */
data class Board(
    val squares: Array<Piece> = Array(64) { Piece.Empty },
    val sideToMove: PieceColor = PieceColor.WHITE,
    val castlingRights: CastlingRights = CastlingRights(),
    val enPassantSquare: Int = -1,
    val halfmoveClock: Int = 0,
    val fullmoveNumber: Int = 1
) {

    companion object {
        const val SIZE = 8
        const val SQUARE_COUNT = 64

        fun squareIndex(file: Int, rank: Int): Int = rank * 8 + file

        fun fileOf(index: Int): Int = index % 8
        fun rankOf(index: Int): Int = index / 8

        fun squareName(index: Int): String {
            val file = 'a' + fileOf(index)
            val rank = '1' + (7 - rankOf(index))
            return "$file$rank"
        }

        fun indexOfSquare(name: String): Int {
            if (name.length != 2) return -1
            val file = name[0] - 'a'
            val rank = '8' - name[1]
            if (file !in 0..7 || rank !in 0..7) return -1
            return squareIndex(file, rank)
        }
    }

    fun get(file: Int, rank: Int): Piece = squares[squareIndex(file, rank)]

    fun get(index: Int): Piece = squares[index]

    fun set(index: Int, piece: Piece): Board {
        val copy = squares.copyOf()
        copy[index] = piece
        return copy(this.sideToMove, this.castlingRights, this.enPassantSquare,
            this.halfmoveClock, this.fullmoveNumber, copy)
    }

    fun set(file: Int, rank: Int, piece: Piece): Board = set(squareIndex(file, rank), piece)

    fun clear(): Board = copy(squares = Array(64) { Piece.Empty })

    fun isEmpty(index: Int): Boolean = squares[index].isEmpty()

    fun pieceAt(index: Int): Piece = squares[index]

    /**
     * Rotate the board 180 degrees (swap perspective). Useful when the detected
     * board is upside-down relative to the player.
     */
    fun rotated(): Board {
        val rotated = Array(64) { Piece.Empty }
        for (i in 0 until 64) {
            val file = fileOf(i)
            val rank = rankOf(i)
            rotated[squareIndex(7 - file, 7 - rank)] = squares[i]
        }
        return copy(
            squares = rotated,
            sideToMove = if (sideToMove == PieceColor.WHITE) PieceColor.BLACK else PieceColor.WHITE
        )
    }

    fun countPieces(): Int = squares.count { !it.isEmpty() }

    fun whitePieces(): List<Pair<Int, Piece>> =
        squares.mapIndexedNotNull { i, p -> if (p.isWhite()) i to p else null }

    fun blackPieces(): List<Pair<Int, Piece>> =
        squares.mapIndexedNotNull { i, p -> if (p.isBlack()) i to p else null }

    private constructor(
        sideToMove: PieceColor,
        castlingRights: CastlingRights,
        enPassantSquare: Int,
        halfmoveClock: Int,
        fullmoveNumber: Int,
        squares: Array<Piece>
    ) : this(squares, sideToMove, castlingRights, enPassantSquare, halfmoveClock, fullmoveNumber)
}

/**
 * Castling availability flags.
 */
data class CastlingRights(
    val whiteKingside: Boolean = true,
    val whiteQueenside: Boolean = true,
    val blackKingside: Boolean = true,
    val blackQueenside: Boolean = true
) {
    fun fenChar(): String {
        val sb = StringBuilder()
        if (whiteKingside) sb.append('K')
        if (whiteQueenside) sb.append('Q')
        if (blackKingside) sb.append('k')
        if (blackQueenside) sb.append('q')
        return if (sb.isEmpty()) "-" else sb.toString()
    }
}

/**
 * A move between two squares, with optional promotion.
 */
data class Move(
    val from: Int,
    val to: Int,
    val promotion: PieceType = PieceType.NONE
) {
    fun uci(): String = "${Board.squareName(from)}${Board.squareName(to)}" +
        (if (promotion != PieceType.NONE) promotion.fenChar.lowercaseChar() else '')

    override fun toString(): String = uci()
}
