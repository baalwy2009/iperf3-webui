Option Explicit

Dim fso, shell, projectPath, batchPath

Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

projectPath = fso.GetParentFolderName(WScript.ScriptFullName)
batchPath = fso.BuildPath(projectPath, "start_webserver.bat")

If Not fso.FileExists(batchPath) Then
    WScript.Quit 1
End If

WScript.Sleep 3000
shell.CurrentDirectory = projectPath
shell.Run "cmd.exe /d /c """ & batchPath & """", 0, False
