Set shell = CreateObject("WScript.Shell")
Set fs = CreateObject("Scripting.FileSystemObject")
base = fs.GetParentFolderName(WScript.ScriptFullName)
command = """" & base & "\node.exe"" """ & base & "\app\server.js"""
shell.Run command, 0, False
