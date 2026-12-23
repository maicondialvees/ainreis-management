Set WshShell = CreateObject("WScript.Shell")
WshShell.Run "cmd /c cd /d ""C:\Users\Maicondouglas\Documents\ainreis-management\apps\api"" && php artisan serve --port=8000", 0, False
WshShell.Run "cmd /c cd /d ""C:\Users\Maicondouglas\Documents\ainreis-management\apps\web"" && php -S localhost:3000", 0, False
WScript.Sleep 1800
On Error Resume Next
WshShell.Run "msedge.exe --app=http://localhost:3000/?login=1", 1, False
If Err.Number <> 0 Then
  Err.Clear
  WshShell.Run "chrome.exe --app=http://localhost:3000/?login=1", 1, False
End If
If Err.Number <> 0 Then
  WshShell.Run "http://localhost:3000/?login=1", 1, False
End If