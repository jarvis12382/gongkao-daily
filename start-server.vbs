' Gongkao Daily - start the local server without a console window
Set fso = CreateObject("Scripting.FileSystemObject")
root = fso.GetParentFolderName(WScript.ScriptFullName)
Set shell = CreateObject("WScript.Shell")
shell.Run "cmd.exe /c """ & root & "\start-server.cmd""", 0, False
