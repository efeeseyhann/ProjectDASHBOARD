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
        handleDelete($pdo);
        break;
    default:
        http_response_code(405);
        echo json_encode(['error' => 'Method not allowed']);
        break;
}

function handleGet($pdo) {
    try {
        $stmt = $pdo->query("SELECT * FROM tasks ORDER BY created_at DESC");
        $tasks = $stmt->fetchAll();
        
        // Decode JSON columns
        foreach ($tasks as &$task) {
            $decoded = json_decode($task['assigned_to']);
            $task['assignedTo'] = is_array($decoded) ? $decoded : [];
            // Map snake_case to camelCase for frontend compatibility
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
    
    if (!isset($data['title']) || !isset($data['department'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Missing required fields']);
        return;
    }

    try {
        $sql = "INSERT INTO tasks (title, description, department, status, assigned_to, deadline_start, deadline_end) 
                VALUES (:title, :description, :department, :status, :assigned_to, :deadline_start, :deadline_end)";
        
        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            ':title' => $data['title'],
            ':description' => $data['description'] ?? '',
            ':department' => $data['department'],
            ':status' => $data['status'] ?? 'Beklemede',
            ':assigned_to' => json_encode($data['assignedTo'] ?? []),
            ':deadline_start' => !empty($data['deadlineStart']) ? $data['deadlineStart'] : null,
            ':deadline_end' => !empty($data['deadlineEnd']) ? $data['deadlineEnd'] : null
        ]);
        
        echo json_encode(['id' => $pdo->lastInsertId(), 'message' => 'Task created']);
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
        // Dynamic update query
        $fields = [];
        $params = [':id' => $data['id']];
        
        if (isset($data['title'])) { $fields[] = "title = :title"; $params[':title'] = $data['title']; }
        if (isset($data['description'])) { $fields[] = "description = :description"; $params[':description'] = $data['description']; }
        if (isset($data['department'])) { $fields[] = "department = :department"; $params[':department'] = $data['department']; }
        if (isset($data['status'])) { $fields[] = "status = :status"; $params[':status'] = $data['status']; }
        if (isset($data['assignedTo'])) { $fields[] = "assigned_to = :assigned_to"; $params[':assigned_to'] = json_encode($data['assignedTo']); }
        if (isset($data['deadlineStart'])) { $fields[] = "deadline_start = :deadline_start"; $params[':deadline_start'] = !empty($data['deadlineStart']) ? $data['deadlineStart'] : null; }
        if (isset($data['deadlineEnd'])) { $fields[] = "deadline_end = :deadline_end"; $params[':deadline_end'] = !empty($data['deadlineEnd']) ? $data['deadlineEnd'] : null; }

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

function handleDelete($pdo) {
    if (!isset($_GET['id'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Missing ID']);
        return;
    }

    try {
        $stmt = $pdo->prepare("DELETE FROM tasks WHERE id = :id");
        $stmt->execute([':id' => $_GET['id']]);
        echo json_encode(['message' => 'Task deleted']);
    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode(['error' => $e->getMessage()]);
    }
}
?>
