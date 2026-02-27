<?php
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once '../db.php';

$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        handleGet($pdo);
        break;
    case 'POST':
        handlePost($pdo);
        break;
    case 'PUT':
        handlePut($pdo);
        break;
    case 'DELETE':
        http_response_code(405);
        echo json_encode(['error' => 'Physical deletion is disabled. Soft delete only.']);
        break;
    default:
        http_response_code(405);
        echo json_encode(['error' => 'Method not allowed']);
        break;
}

function handleGet($pdo) {
    try {
        $stmt = $pdo->query("SELECT * FROM tasks WHERE status != 'deleted' ORDER BY created_at DESC");
        $tasks = $stmt->fetchAll();
        
        foreach ($tasks as &$task) {
            $decoded = json_decode($task['assigned_to']);
            $task['assignedTo'] = is_array($decoded) ? $decoded : [];
            $task['deadlineStart'] = $task['deadline_start'];
            $task['deadlineEnd'] = $task['deadline_end'];
            unset($task['assigned_to']);
            unset($task['deadline_start']);
            unset($task['deadline_end']);
        }
        
        echo json_encode($tasks);
    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode(['error' => $e->getMessage()]);
    }
}

function handlePost($pdo) {
    $data = json_decode(file_get_contents('php://input'), true);
    
    if (!isset($data['title']) || !isset($data['department']) || !isset($data['deadlineStart']) || !isset($data['deadlineEnd'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Missing required fields']);
        return;
    }

    $start = new DateTime($data['deadlineStart']);
    $end = new DateTime($data['deadlineEnd']);
    $diff = $start->diff($end)->days;
    $duration = $diff + 1;
    
    $size = 'small';
    if ($duration >= 4) $size = 'big';
    elseif ($duration >= 2) $size = 'medium';

    $type = $data['type'] ?? 'normal';
    
    if ($type === 'progress' && $size === 'small') {
        http_response_code(400);
        echo json_encode(['error' => "Progress task küçük olamaz. Lütfen bitiş tarihini en az 2 gün (örn. $duration gün yerine) uzağa ayarlayın."]);
        return;
    }

    try {
        $sql = "INSERT INTO tasks (title, description, type, size, department, status, assigned_to, deadline_start, deadline_end) 
                VALUES (:title, :description, :type, :size, :department, 'active', :assigned_to, :deadline_start, :deadline_end)";
        
        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            ':title' => $data['title'],
            ':description' => $data['description'] ?? '',
            ':type' => $type,
            ':size' => $size,
            ':department' => $data['department'],
            ':assigned_to' => json_encode($data['assignedTo'] ?? []),
            ':deadline_start' => $data['deadlineStart'],
            ':deadline_end' => $data['deadlineEnd']
        ]);
        
        echo json_encode(['id' => $pdo->lastInsertId(), 'message' => 'Task created', 'size' => $size]);
    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode(['error' => $e->getMessage()]);
    }
}

function handlePut($pdo) {
    $data = json_decode(file_get_contents('php://input'), true);
    
    if (!isset($data['id'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Missing ID']);
        return;
    }

    try {
        $fields = [];
        $params = [':id' => $data['id']];
        
        if (isset($data['title'])) { $fields[] = "title = :title"; $params[':title'] = $data['title']; }
        if (isset($data['description'])) { $fields[] = "description = :description"; $params[':description'] = $data['description']; }
        if (isset($data['department'])) { $fields[] = "department = :department"; $params[':department'] = $data['department']; }
        if (isset($data['status'])) { $fields[] = "status = :status"; $params[':status'] = $data['status']; }
        if (isset($data['assignedTo'])) { $fields[] = "assigned_to = :assigned_to"; $params[':assigned_to'] = json_encode($data['assignedTo']); }
        
        $needsSizeRecalc = false;
        if (isset($data['deadlineStart'])) { 
            $fields[] = "deadline_start = :deadline_start"; 
            $params[':deadline_start'] = $data['deadlineStart']; 
            $needsSizeRecalc = true;
        }
        if (isset($data['deadlineEnd'])) { 
            $fields[] = "deadline_end = :deadline_end"; 
            $params[':deadline_end'] = $data['deadlineEnd']; 
            $needsSizeRecalc = true;
        }
        if (isset($data['type'])) {
            $fields[] = "type = :type";
            $params[':type'] = $data['type'];
            $needsSizeRecalc = true;
        }

        if ($needsSizeRecalc) {
            $stmt = $pdo->prepare("SELECT deadline_start, deadline_end, type FROM tasks WHERE id = :id");
            $stmt->execute([':id' => $data['id']]);
            $existing = $stmt->fetch();
            
            $startStr = $data['deadlineStart'] ?? $existing['deadline_start'];
            $endStr = $data['deadlineEnd'] ?? $existing['deadline_end'];
            $currentType = $data['type'] ?? $existing['type'];

            if ($startStr && $endStr) {
                $start = new DateTime($startStr);
                $end = new DateTime($endStr);
                $duration = $start->diff($end)->days + 1;
                $size = 'small';
                if ($duration >= 4) $size = 'big';
                elseif ($duration >= 2) $size = 'medium';

                if ($currentType === 'progress' && $size === 'small') {
                    http_response_code(400);
                    echo json_encode(['error' => "Progress task küçük olamaz. Lütfen bitiş tarihini en az 2 gün uzağa ayarlayın."]);
                    return;
                }
                
                $fields[] = "size = :size";
                $params[':size'] = $size;
            }
        }

        if (empty($fields)) {
            echo json_encode(['message' => 'No changes']);
            return;
        }

        $sql = "UPDATE tasks SET " . implode(', ', $fields) . " WHERE id = :id";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        
        echo json_encode(['message' => 'Task updated']);
    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode(['error' => $e->getMessage()]);
    }
}
?>
