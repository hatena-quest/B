document.addEventListener('DOMContentLoaded', () => {
    // キャンバスとコンテキストの設定
    const canvas = document.getElementById('tetris');
    const ctx = canvas.getContext('2d');
    const nextPieceCanvas = document.getElementById('nextPiece');
    const nextPieceCtx = nextPieceCanvas.getContext('2d');
    
    // キャンバスのサイズを設定
    const blockSize = 30;
    const rows = 20;
    const cols = 10;
    
    // ゲームの状態
    let score = 0;
    let level = 1;
    let gameOver = false;
    let gameLoop;
    let dropCounter = 0;
    let dropInterval = 1000; // ミリ秒
    let lastTime = 0;
    
    // テトリミノの形状と色
    const pieces = [
        { shape: [[1, 1, 1, 1]], color: '#00F0F0' }, // I
        { shape: [[1, 1, 1], [0, 1, 0]], color: '#A020F0' }, // T
        { shape: [[1, 1, 1], [1, 0, 0]], color: '#0000FF' }, // L
        { shape: [[1, 1, 1], [0, 0, 1]], color: '#FFA500' }, // J
        { shape: [[1, 1], [1, 1]], color: '#FFFF00' }, // O
        { shape: [[1, 1, 0], [0, 1, 1]], color: '#00FF00' }, // S
        { shape: [[0, 1, 1], [1, 1, 0]] , color: '#FF0000' }  // Z
    ];
    
    // ゲームボード
    const board = Array(rows).fill().map(() => Array(cols).fill(0));
    
    // 現在のピースと次のピース
    let currentPiece = null;
    let nextPiece = null;
    
    // 新しいピースを作成
    function createPiece() {
        const piece = pieces[Math.floor(Math.random() * pieces.length)];
        return {
            shape: piece.shape,
            color: piece.color,
            pos: { x: Math.floor(cols / 2) - Math.floor(piece.shape[0].length / 2), y: 0 }
        };
    }
    
    // ピースを描画
    function drawPiece(piece, ctx) {
        piece.shape.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value) {
                    ctx.fillStyle = piece.color;
                    ctx.fillRect(
                        (piece.pos.x + x) * blockSize,
                        (piece.pos.y + y) * blockSize,
                        blockSize - 1,
                        blockSize - 1
                    );
                }
            });
        });
    }
    
    // ボードを描画
    function drawBoard() {
        // ボードをクリア
        ctx.fillStyle = '#111';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // ボードの状態を描画
        board.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value) {
                    ctx.fillStyle = value;
                    ctx.fillRect(
                        x * blockSize,
                        y * blockSize,
                        blockSize - 1,
                        blockSize - 1
                    );
                }
            });
        });
        
        // 現在のピースを描画
        if (currentPiece) {
            drawPiece(currentPiece, ctx);
        }
    }
    
    // 次のピースを描画
    function drawNextPiece() {
        nextPieceCtx.fillStyle = '#111';
        nextPieceCtx.fillRect(0, 0, nextPieceCanvas.width, nextPieceCanvas.height);
        
        if (nextPiece) {
            // 中央に配置するためのオフセットを計算
            const offsetX = (nextPieceCanvas.width / blockSize - nextPiece.shape[0].length) / 2;
            const offsetY = (nextPieceCanvas.height / blockSize - nextPiece.shape.length) / 2;
            
            nextPiece.shape.forEach((row, y) => {
                row.forEach((value, x) => {
                    if (value) {
                        nextPieceCtx.fillStyle = nextPiece.color;
                        nextPieceCtx.fillRect(
                            (x + offsetX) * blockSize,
                            (y + offsetY) * blockSize,
                            blockSize - 1,
                            blockSize - 1
                        );
                    }
                });
            });
        }
    }
    
    // 衝突判定
    function collision(x, y, piece) {
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col] !== 0) {
                    const newX = x + col;
                    const newY = y + row;
                    
                    if (
                        newX < 0 ||
                        newX >= cols ||
                        newY >= rows ||
                        (newY >= 0 && board[newY][newX])
                    ) {
                        return true;
                    }
                }
            }
        }
        return false;
    }
    
    // ピースをボードに固定
    function merge() {
        currentPiece.shape.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value) {
                    const boardY = currentPiece.pos.y + y;
                    if (boardY >= 0) {
                        board[boardY][currentPiece.pos.x + x] = currentPiece.color;
                    }
                }
            });
        });
    }
    
    // 行が埋まっているかチェック
    function checkLines() {
        let linesCleared = 0;
        
        outer: for (let y = rows - 1; y >= 0; y--) {
            for (let x = 0; x < cols; x++) {
                if (board[y][x] === 0) {
                    continue outer;
                }
            }
            
            // 行を削除
            board.splice(y, 1);
            // 新しい行を追加
            board.unshift(Array(cols).fill(0));
            linesCleared++;
            y++; // 同じ行を再度チェック
        }
        
        // スコアを更新
        if (linesCleared > 0) {
            const linePoints = [0, 40, 100, 300, 1200];
            score += linePoints[linesCleared] * level;
            document.getElementById('score').textContent = score;
            
            // レベルアップ（10行消すごとにレベルアップ）
            const newLevel = Math.floor(score / 1000) + 1;
            if (newLevel > level) {
                level = newLevel;
                document.getElementById('level').textContent = level;
                dropInterval = Math.max(100, 1000 - (level - 1) * 100); // レベルが上がるごとに速くなる
            }
        }
    }
    
    // ゲームオーバーチェック
    function checkGameOver() {
        return board.some(row => row.some(cell => cell !== 0));
    }
    
    // ゲームリセット
    function resetGame() {
        // ボードをクリア
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                board[y][x] = 0;
            }
        }
        
        // スコアとレベルをリセット
        score = 0;
        level = 1;
        dropInterval = 1000;
        document.getElementById('score').textContent = '0';
        document.getElementById('level').textContent = '1';
        
        // 新しいゲームを開始
        gameOver = false;
        nextPiece = createPiece();
        spawnPiece();
    }
    
    // 新しいピースを生成
    function spawnPiece() {
        currentPiece = nextPiece || createPiece();
        nextPiece = createPiece();
        
        // ゲームオーバーチェック
        if (collision(currentPiece.pos.x, currentPiece.pos.y, currentPiece)) {
            gameOver = true;
            alert('ゲームオーバー！ スコア: ' + score);
            resetGame();
        }
        
        // 次のピースを描画
        drawNextPiece();
    }
    
    // ピースを回転
    function rotate() {
        if (!currentPiece) return;
        
        const originalShape = currentPiece.shape;
        
        // 転置して各行を反転（時計回り90度回転）
        const rows = currentPiece.shape.length;
        const cols = currentPiece.shape[0].length;
        const newShape = [];
        
        for (let x = 0; x < cols; x++) {
            const newRow = [];
            for (let y = rows - 1; y >= 0; y--) {
                newRow.push(currentPiece.shape[y][x]);
            }
            newShape.push(newRow);
        }
        
        const originalShapeBackup = currentPiece.shape;
        currentPiece.shape = newShape;
        
        // 回転後に衝突する場合は元に戻す
        if (collision(currentPiece.pos.x, currentPiece.pos.y, currentPiece)) {
            currentPiece.shape = originalShapeBackup;
        }
    }
    
    // キーボード入力の処理
    document.addEventListener('keydown', event => {
        if (gameOver) return;
        
        switch (event.key) {
            case 'ArrowLeft':
                if (!collision(currentPiece.pos.x - 1, currentPiece.pos.y, currentPiece)) {
                    currentPiece.pos.x--;
                }
                break;
                
            case 'ArrowRight':
                if (!collision(currentPiece.pos.x + 1, currentPiece.pos.y, currentPiece)) {
                    currentPiece.pos.x++;
                }
                break;
                
            case 'ArrowDown':
                if (!collision(currentPiece.pos.x, currentPiece.pos.y + 1, currentPiece)) {
                    currentPiece.pos.y++;
                }
                break;
                
            case 'ArrowUp':
                rotate();
                break;
                
            case ' ':
                // ハードドロップ
                while (!collision(currentPiece.pos.x, currentPiece.pos.y + 1, currentPiece)) {
                    currentPiece.pos.y++;
                }
                merge();
                checkLines();
                spawnPiece();
                break;
        }
    });
    
    // スタートボタンの処理
    document.getElementById('startButton').addEventListener('click', () => {
        if (gameLoop) {
            cancelAnimationFrame(gameLoop);
        }
        resetGame();
        gameLoop = requestAnimationFrame(update);
    });
    
    // ゲームループ
    function update(time = 0) {
        if (gameOver) return;
        
        const deltaTime = time - lastTime;
        lastTime = time;
        
        dropCounter += deltaTime;
        if (dropCounter > dropInterval) {
            if (!collision(currentPiece.pos.x, currentPiece.pos.y + 1, currentPiece)) {
                currentPiece.pos.y++;
            } else {
                merge();
                checkLines();
                spawnPiece();
            }
            dropCounter = 0;
        }
        
        drawBoard();
        gameLoop = requestAnimationFrame(update);
    }
    
    // 初期化
    resetGame();
    drawBoard();
    drawNextPiece();
    
    // ゲームループを開始
    gameLoop = requestAnimationFrame(update);
});
