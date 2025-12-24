; Script tạo bộ cài JVM Tool (Đã thêm JAVA_HOME vào Path)

#define MyAppName "JVM Tool"
#define MyAppVersion "1.0"
#define MyAppPublisher "Sep29th"
#define MyAppExeName "jvm.exe"

[Setup]
AppId={{JVM-TOOL-UNIQUE-ID-12345}}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
; Mặc định vào Program Files
DefaultDirName={autopf}\{#MyAppName}
DisableDirPage=no
UsePreviousAppDir=yes
OutputBaseFilename=JVM_Tool_Setup
Compression=lzma
SolidCompression=yes
; Bắt buộc quyền Admin để ghi System Registry
PrivilegesRequired=admin
; Thông báo cho Windows cập nhật lại biến môi trường ngay sau khi cài
ChangesEnvironment=yes

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Files]
; CHÚ Ý: Đảm bảo đường dẫn Source đúng
Source: "F:\jvm-tool\dist\{#MyAppExeName}"; DestDir: "{app}"; Flags: ignoreversion

[Registry]
; 1. Tạo biến hệ thống JAVA_HOME trỏ vào thư mục Symlink (C:\ProgramData\JVM_Tool\Current)
; {commonappdata} chính là C:\ProgramData
Root: HKLM; Subkey: "SYSTEM\CurrentControlSet\Control\Session Manager\Environment"; \
    ValueType: expandsz; ValueName: "JAVA_HOME"; ValueData: "{commonappdata}\JVM_Tool\Current"; \
    Flags: createvalueifdoesntexist uninsdeletevalue

; 2. Thêm đường dẫn tool ({app}) vào Path để gõ lệnh 'jvm' ở bất cứ đâu
Root: HKLM; Subkey: "SYSTEM\CurrentControlSet\Control\Session Manager\Environment"; \
    ValueType: expandsz; ValueName: "Path"; ValueData: "{olddata};{app}"; \
    Check: NeedsAddPath(ExpandConstant('{app}'))

; 3. Thêm %JAVA_HOME%\bin vào Path
Root: HKLM; Subkey: "SYSTEM\CurrentControlSet\Control\Session Manager\Environment"; \
    ValueType: expandsz; ValueName: "Path"; ValueData: "{olddata};%JAVA_HOME%\bin"; \
    Check: NeedsAddPath('%JAVA_HOME%\bin')

[Run]
; Chạy lệnh setup để tạo cấu trúc thư mục (nhưng Environment đã được Inno Setup lo rồi)
Filename: "{app}\{#MyAppExeName}"; Parameters: "setup"; \
    Description: "Khoi tao thu muc he thong"; \
    Flags: nowait postinstall runascurrentuser

[Code]
// Hàm kiểm tra tránh trùng Path
function NeedsAddPath(Param: string): boolean;
var
  OrigPath: string;
begin
  if not RegQueryStringValue(HKEY_LOCAL_MACHINE,
    'SYSTEM\CurrentControlSet\Control\Session Manager\Environment',
    'Path', OrigPath)
  then begin
    Result := True;
    exit;
  end;
  // Tìm xem chuỗi đã có chưa (Case insensitive)
  Result := Pos(';' + Param + ';', ';' + OrigPath + ';') = 0;
end;