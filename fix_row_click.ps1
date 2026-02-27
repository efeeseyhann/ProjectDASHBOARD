
$path = "c:\xampp\htdocs\ProjectDASHBOARD\assets\js\tasks.js"
$content = Get-Content $path -Raw

# 1. Update Event Listener Selector
$content = $content -replace "td\.cursor-pointer", "tr.cursor-pointer"

# 2. Update renderTasks HTML - Make TR clickable
# Finding the TR start in renderTasks
# The pattern is: return `\n\s+<tr>
# We replace it with the TR having class and data attribute
$content = $content -replace "return `\s+<tr>", "return ``
            <tr class=`"cursor-pointer group hover:bg-slate-800/50 transition-colors`" data-task-id=`"`${task.id}`">"

# 3. Update renderTasks HTML - Remove click from TD
# The pattern is: <td class="cursor-pointer group" data-task-id="${task.id}">
$content = $content -replace '<td class="cursor-pointer group" data-task-id="\${task.id}">', '<td>'

# 4. Add delete-btn class to Delete button
# We look for the delete button string
$content = $content -replace 'class="px-3 py-1.5 rounded-lg bg-red-500/10', 'class="delete-btn px-3 py-1.5 rounded-lg bg-red-500/10'

# 5. Add check for delete-btn in event listener
# We need to insert the check at the beginning of the click handler
$content = $content -replace "taskListContainer.addEventListener\('click', function \(e\) \{", "taskListContainer.addEventListener('click', function (e) {`n            if (e.target.closest('.delete-btn')) return;"

$content | Set-Content $path -Encoding UTF8
Write-Host "Updated tasks.js for row click."
