; AXON-Setup.iss: the one-file Windows setup of AXON (prompt 105), Inno Setup 7 (6.3+ works too).
; Built by build-setup.ps1: ISCC /DAppVersion=<x.y.z> /DPgInstaller=<postgresql-17...exe> AXON-Setup.iss
;
; It wraps Mazen's installer\install.ps1 WITHOUT changing it:
;   1. the wizard asks what install.ps1 would ask (the first administrator, the second backup
;      folder, the network option, the "postgres" password when PostgreSQL 17 is already there),
;   2. the release package + the PostgreSQL installer go to a temp setup folder OUTSIDE C:\DrBa7r
;      (install.ps1 refuses to run from inside it),
;   3. ssPostInstall: the passwords go to a file in {tmp} (this user only), run-install.ps1 reads
;      and deletes it at once and calls install.ps1 with every value (no prompt),
;   4. success: the AXON shortcuts replace install.ps1's "DrBa7r ERP.url", the temp folder is deleted;
;      failure: an Arabic message + the log folder, no shortcut.
; The uninstaller runs C:\DrBa7r\installer\uninstall.ps1 (the service only): the database, the
; settings and the backups STAY. It never drops the database.

#ifndef AppVersion
  #define AppVersion "1.4.0"
#endif
#ifndef PgInstaller
  #error Pass the PostgreSQL 17 installer: ISCC /DPgInstaller=<path> (build-setup.ps1 does it).
#endif
#define PgInstallerName ExtractFileName(PgInstaller)
#define AppUrl "http://localhost:8080/"
; install.ps1 always installs here ($DrBa7rRoot in installer\common.ps1)
#define AppRoot "C:\DrBa7r"
#define SetupDir "{commonappdata}\AXON\setup-" + AppVersion
#define HasArabic FileExists(AddBackslash(CompilerPath) + "Languages\Arabic.isl")
#define HasGuide FileExists(AddBackslash(SourcePath) + "staging\guide\INSTALL_AR.md")

[Setup]
AppId={{1540018C-7BE4-4993-A4AF-F28FD45F6A35}
AppName=AXON
AppVersion={#AppVersion}
AppVerName=AXON {#AppVersion}
AppPublisher=AXON
VersionInfoVersion={#AppVersion}
VersionInfoProductName=AXON
VersionInfoDescription=AXON Setup
; no directory page: install.ps1 decides the folder
DefaultDirName={#AppRoot}
DisableDirPage=yes
UsePreviousAppDir=no
DirExistsWarning=no
DisableProgramGroupPage=yes
DisableWelcomePage=no
PrivilegesRequired=admin
; a 64-bit installer: {sys} is the real System32 (64-bit PowerShell, as install.ps1 requires)
SetupArchitecture=x64
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
SetupIconFile=staging\axon.ico
UninstallDisplayIcon={app}\axon.ico
UninstallDisplayName=AXON
WizardStyle=modern
WizardImageFile=staging\axon-wizard.png
WizardSmallImageFile=staging\axon-small.png
OutputDir=output
OutputBaseFilename=AXON-Setup-{#AppVersion}
Compression=lzma2/max
SolidCompression=yes
LZMANumBlockThreads=4
CloseApplications=no
RestartIfNeededByRun=no
ShowLanguageDialog=no

[Languages]
#if HasArabic
Name: "ar"; MessagesFile: "compiler:Languages\Arabic.isl"
#else
Name: "en"; MessagesFile: "compiler:Default.isl"
#endif

[Messages]
WelcomeLabel2=هيتسطّب AXON على الجهاز ده: البرنامج، وقاعدة البيانات (PostgreSQL 17)، وخدمة بتقوم لوحدها مع الويندوز.%n%nالتسطيب بياخد من 5 لـ 15 دقيقة. اقفل البرامج التانية قبل ما تكمّل.
FinishedLabelNoIcons=AXON اتسطّب. افتحه من اختصار AXON على سطح المكتب، وادخل باسم مدير البرنامج وكلمة السر اللي كتبتهم.
FinishedLabel=AXON اتسطّب. افتحه من اختصار AXON على سطح المكتب، وادخل باسم مدير البرنامج وكلمة السر اللي كتبتهم.
ConfirmUninstall=هيتشال AXON من الجهاز ده: خدمة البرنامج والاختصارات بس.%n%nقاعدة البيانات والإعدادات والنسخ الاحتياطية هيفضلوا زي ما هما في C:\DrBa7r، ومفيش بيانات هتتمسح.%n%nتكمّل؟
UninstalledAll=AXON اتشال من الجهاز ده (الخدمة والاختصارات).%n%nقاعدة البيانات والإعدادات والنسخ الاحتياطية لسه موجودين في C:\DrBa7r. لو عايز تمسح كل حاجة على جهاز تجربة: دليل التسطيب (البداية من الأول).
UninstalledMost=AXON اتشال من الجهاز ده (الخدمة والاختصارات).%n%nقاعدة البيانات والإعدادات والنسخ الاحتياطية لسه موجودين في C:\DrBa7r. لو عايز تمسح كل حاجة على جهاز تجربة: دليل التسطيب (البداية من الأول).

[Files]
; the release package and the PostgreSQL installer: a temp setup folder outside C:\DrBa7r,
; deleted after a successful install (kept after a failure: the uninstaller removes it)
Source: "staging\package\*"; DestDir: "{#SetupDir}\package"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#PgInstaller}"; DestDir: "{#SetupDir}"; Flags: ignoreversion nocompression
Source: "run-install.ps1"; DestDir: "{#SetupDir}"; Flags: ignoreversion
Source: "staging\axon.ico"; DestDir: "{app}"; Flags: ignoreversion
#if HasGuide
Source: "staging\guide\INSTALL_AR.md"; DestDir: "{app}"; Flags: ignoreversion
#endif

[UninstallDelete]
; the shortcuts are made by [Code] after a successful install
Type: files; Name: "{commondesktop}\AXON.url"
Type: files; Name: "{commondesktop}\DrBa7r ERP.url"
Type: filesandordirs; Name: "{commonprograms}\AXON"

[Run]
Filename: "{#AppUrl}"; Description: "افتح AXON دلوقتي"; Flags: postinstall shellexec nowait skipifsilent runasoriginaluser; Check: InstallSucceeded

[Code]
const
  NL = #13#10;
  STATE_NOT_RUN = 0;
  STATE_OK = 1;
  STATE_WARNING = 2;   { install.ps1: "installed and running, but a last step failed" }
  STATE_FAILED = 3;
  EnvFile = '{#AppRoot}\config\.env';
  LogsDir = '{#AppRoot}\logs';
  IconFile = '{#AppRoot}\axon.ico';
  GuideFile = '{#AppRoot}\INSTALL_AR.md';
  BackupScript = '{#AppRoot}\installer\backup-now.ps1';
  UninstallScript = '{#AppRoot}\installer\uninstall.ps1';
  PgServiceKey = 'SYSTEM\CurrentControlSet\Services\postgresql-x64-17';

var
  AdminPage: TWizardPage;
  NameEdit: TNewEdit;
  PasswordEdit: TPasswordEdit;
  ConfirmEdit: TPasswordEdit;
  BackupEdit: TNewEdit;
  NetworkCheck: TNewCheckBox;
  PgPage: TInputQueryWizardPage;
  PgInstalled: Boolean;
  InstallState: Integer;
  InstallMessage: String;

{ ---------- shared ---------- }

function PowerShellExe: String;
begin
  Result := ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe');
end;

function SetupFolder: String;
begin
  Result := ExpandConstant('{#SetupDir}');
end;

function StartMenuFolder: String;
begin
  Result := ExpandConstant('{commonprograms}\AXON');
end;

function AlreadyInstalledText: String;
begin
  Result := 'AXON متسطب بالفعل على الجهاز ده. لو عايز تسطّب من الأول، شوف دليل التسطيب (البداية من الأول).';
end;

{ A path for the command line: never ends in a backslash (\" would escape the quote). }
function QuotePath(const Path: String): String;
var
  Value: String;
begin
  Value := Path;
  if (Length(Value) > 0) and (Value[Length(Value)] = '\') then
    Value := Value + '.';
  Result := '"' + Value + '"';
end;

{ ---------- before the wizard ---------- }

function InitializeSetup: Boolean;
begin
  Result := True;
  { install.ps1 never writes over an install: stop here, before anything is copied }
  if FileExists(EnvFile) then
  begin
    SuppressibleMsgBox(AlreadyInstalledText, mbCriticalError, MB_OK, IDOK);
    Result := False;
  end;
end;

{ ---------- the page «بيانات مدير البرنامج» ---------- }

function AddLabel(const Caption: String; Top: Integer): TNewStaticText;
begin
  Result := TNewStaticText.Create(AdminPage);
  Result.Parent := AdminPage.Surface;
  Result.Caption := Caption;
  Result.Left := 0;
  Result.Top := Top;
end;

function AddEdit(Top, Width: Integer): TNewEdit;
begin
  Result := TNewEdit.Create(AdminPage);
  Result.Parent := AdminPage.Surface;
  Result.Left := 0;
  Result.Top := Top;
  Result.Width := Width;
end;

function AddPasswordEdit(Top: Integer): TPasswordEdit;
begin
  Result := TPasswordEdit.Create(AdminPage);
  Result.Parent := AdminPage.Surface;
  Result.Password := True;
  Result.Left := 0;
  Result.Top := Top;
  Result.Width := AdminPage.SurfaceWidth;
end;

procedure BrowseBackupClick(Sender: TObject);
var
  Dir: String;
begin
  Dir := Trim(BackupEdit.Text);
  if BrowseForFolder('اختار فولدر النسخة الاحتياطية التانية (فولدر OneDrive أو فلاشة):', Dir, False) then
    BackupEdit.Text := Dir;
end;

procedure InitializeWizard;
var
  Row, EditTop, BrowseWidth: Integer;
  BrowseButton: TNewButton;
  Hint: TNewStaticText;
begin
  PgInstalled := RegKeyExists(HKLM, PgServiceKey);
  InstallState := STATE_NOT_RUN;

  AdminPage := CreateCustomPage(wpWelcome, 'بيانات مدير البرنامج',
    'أول مستخدم في AXON (مدير البرنامج)، وفولدر النسخة الاحتياطية التانية.');
  Row := ScaleY(46);
  EditTop := ScaleY(16);

  NameEdit := AddEdit(EditTop, AdminPage.SurfaceWidth);
  NameEdit.MaxLength := 30;
  AddLabel('اسم المستخدم (حروف إنجليزي وأرقام و . _ - ، من 3 لـ 30):', 0).FocusControl := NameEdit;

  PasswordEdit := AddPasswordEdit(Row + EditTop);
  AddLabel('كلمة السر (8 حروف على الأقل):', Row).FocusControl := PasswordEdit;
  ConfirmEdit := AddPasswordEdit(2 * Row + EditTop);
  AddLabel('تأكيد كلمة السر:', 2 * Row).FocusControl := ConfirmEdit;

  BrowseWidth := ScaleX(80);
  BackupEdit := AddEdit(3 * Row + EditTop, AdminPage.SurfaceWidth - BrowseWidth - ScaleX(8));
  AddLabel('فولدر النسخة الاحتياطية التانية (اختياري: فولدر OneDrive أو فلاشة):', 3 * Row).FocusControl := BackupEdit;
  BrowseButton := TNewButton.Create(AdminPage);
  BrowseButton.Parent := AdminPage.Surface;
  BrowseButton.Caption := 'اختيار...';
  BrowseButton.Width := BrowseWidth;
  BrowseButton.Height := ScaleY(23);
  BrowseButton.Left := AdminPage.SurfaceWidth - BrowseWidth;
  BrowseButton.Top := 3 * Row + EditTop - ScaleY(1);
  BrowseButton.OnClick := @BrowseBackupClick;

  NetworkCheck := TNewCheckBox.Create(AdminPage);
  NetworkCheck.Parent := AdminPage.Surface;
  NetworkCheck.Caption := 'السماح لأجهزة الشبكة تفتح البرنامج';
  NetworkCheck.Left := 0;
  NetworkCheck.Top := 4 * Row + ScaleY(4);
  NetworkCheck.Width := AdminPage.SurfaceWidth;
  NetworkCheck.Height := ScaleY(17);
  NetworkCheck.Checked := False;
  Hint := AddLabel('بيفتح البرنامج لأجهزة المكتب اللي على نفس الشبكة (الشبكات الخاصة بس).', 4 * Row + ScaleY(24));
  Hint.Font.Color := clGray;

  { only when PostgreSQL 17 is already installed (install.ps1 would ask for it) }
  PgPage := CreateInputQueryPage(AdminPage.ID, 'كلمة سر PostgreSQL',
    'PostgreSQL 17 متسطب قبل كده على الجهاز ده.',
    'اكتب كلمة سر المستخدم postgres بتاع PostgreSQL 17 اللي على الجهاز. لو كان اتسطب مع AXON قبل كده، ' +
    'هتلاقيها في الملف C:\DrBa7r\config\postgres-superuser.txt (افتحه كـ Administrator، وانسخه قبل ما تمسح الفولدر).');
  PgPage.Add('كلمة سر postgres:', True);
end;

function IsNameChar(C: Char): Boolean;
begin
  Result := ((C >= 'A') and (C <= 'Z')) or ((C >= 'a') and (C <= 'z')) or
    ((C >= '0') and (C <= '9')) or (C = '.') or (C = '_') or (C = '-');
end;

function IsAbsolutePath(const Path: String): Boolean;
begin
  Result := ((Length(Path) >= 3) and (Path[2] = ':') and (Path[3] = '\')) or (Copy(Path, 1, 2) = '\\');
end;

{ The same rules as install.ps1 (and its Format-EnvLine), told in Arabic before anything runs. }
function AdminPageProblem: String;
var
  Name, Password, Backup: String;
  I: Integer;
begin
  Result := '';
  Name := Trim(NameEdit.Text);
  Password := PasswordEdit.Text;
  Backup := Trim(BackupEdit.Text);

  if (Length(Name) < 3) or (Length(Name) > 30) then
  begin
    Result := 'اسم المستخدم لازم يبقى من 3 لـ 30 حرف.';
    Exit;
  end;
  for I := 1 to Length(Name) do
    if not IsNameChar(Name[I]) then
    begin
      Result := 'اسم المستخدم حروف إنجليزي وأرقام و . _ - بس (من غير مسافات).';
      Exit;
    end;
  if Length(Password) < 8 then
    Result := 'كلمة السر لازم تبقى 8 حروف على الأقل.'
  else if CompareText(Password, 'admin123') = 0 then
    Result := 'كلمة السر admin123 مش مسموحة: اختار كلمة سر أقوى.'
  else if CompareText(Password, Name) = 0 then
    Result := 'كلمة السر مينفعش تبقى زي اسم المستخدم.'
  else if Password <> ConfirmEdit.Text then
    Result := 'كلمة السر وتأكيدها مش زي بعض.'
  else if (Pos('''', Password) > 0) and (Pos('"', Password) > 0) then
    Result := 'كلمة السر مينفعش يكون فيها '' و " مع بعض.'
  else if (Pos('''', Password) > 0) and ((Pos('\n', Password) > 0) or (Pos('\r', Password) > 0)) then
    Result := 'كلمة السر اللي فيها '' مينفعش يكون فيها \n أو \r.'
  else if (Backup <> '') and not IsAbsolutePath(Backup) then
    Result := 'اكتب مسار الفولدر كامل (زي D:\AXON-backups)، أو اختاره بزرار «اختيار».'
  else if (Backup <> '') and ((CompareText(Backup, '{#AppRoot}') = 0) or
    (CompareText(Copy(Backup, 1, Length('{#AppRoot}') + 1), '{#AppRoot}\') = 0)) then
    Result := 'اختار فولدر برّه C:\DrBa7r (الأحسن فولدر OneDrive أو فلاشة).';
end;

function NextButtonClick(CurPageID: Integer): Boolean;
var
  Problem: String;
begin
  Result := True;
  if CurPageID = AdminPage.ID then
  begin
    Problem := AdminPageProblem;
    if Problem <> '' then
    begin
      MsgBox(Problem, mbError, MB_OK);
      Result := False;
    end;
  end
  else if CurPageID = PgPage.ID then
  begin
    if PgPage.Values[0] = '' then
    begin
      MsgBox('اكتب كلمة سر المستخدم postgres.', mbError, MB_OK);
      Result := False;
    end;
  end;
end;

function ShouldSkipPage(PageID: Integer): Boolean;
begin
  Result := (PageID = PgPage.ID) and not PgInstalled;
end;

function UpdateReadyMemo(Space, NewLine, MemoUserInfoInfo, MemoDirInfo, MemoTypeInfo,
  MemoComponentsInfo, MemoGroupInfo, MemoTasksInfo: String): String;
var
  Backup, Network: String;
begin
  Backup := Trim(BackupEdit.Text);
  if Backup = '' then
    Backup := 'مفيش (مش مستحسن: نسخة على نفس الجهاز بتضيع معاه)';
  if NetworkCheck.Checked then
    Network := 'مسموح'
  else
    Network := 'مش مسموح';
  Result := 'مدير البرنامج:' + NewLine + Space + Trim(NameEdit.Text) + NewLine + NewLine +
    'فولدر النسخة الاحتياطية التانية:' + NewLine + Space + Backup + NewLine + NewLine +
    'أجهزة الشبكة:' + NewLine + Space + Network + NewLine + NewLine +
    'البرنامج هيتسطّب في:' + NewLine + Space + '{#AppRoot}' + NewLine + NewLine +
    'التسطيب بياخد من 5 لـ 15 دقيقة.';
end;

{ ---------- the install (ssPostInstall) ---------- }

{ install.ps1's own message: its "INSTALL FAILED: ..." line, else the last line. }
function FindInstallMessage(const Lines: TArrayOfString): String;
var
  I, P: Integer;
begin
  Result := '';
  for I := GetArrayLength(Lines) - 1 downto 1 do
  begin
    P := Pos('INSTALL FAILED:', Lines[I]);
    if P > 0 then
    begin
      Result := Trim(Copy(Lines[I], P + Length('INSTALL FAILED:'), Length(Lines[I])));
      Exit;
    end;
  end;
  for I := GetArrayLength(Lines) - 1 downto 1 do
    if Trim(Lines[I]) <> '' then
    begin
      Result := Trim(Lines[I]);
      Exit;
    end;
end;

function OutputHas(const Lines: TArrayOfString; const Text: String): Boolean;
var
  I: Integer;
begin
  Result := False;
  for I := 1 to GetArrayLength(Lines) - 1 do
    if Pos(Text, Lines[I]) > 0 then
    begin
      Result := True;
      Exit;
    end;
end;

function ArabicReason(const Msg: String): String;
begin
  if Pos('database "drba7r" already exists', Msg) > 0 then
    Result := 'فيه قاعدة بيانات اسمها drba7r من تسطيبة قديمة على الجهاز ده، والتسطيب عمره ما يمسح بيانات. ' +
      'لو ده جهاز تجربة: امسح التسطيبة القديمة بدليل التسطيب (البداية من الأول) وسطّب تاني.'
  else if Pos('already installed', Msg) > 0 then
    Result := AlreadyInstalledText
  else if Pos('is used by another program', Msg) > 0 then
    Result := 'فيه برنامج تاني ماسك بورت محتاجينه (3000 أو 8080 أو 5432). اقفل البرنامج ده وسطّب تاني.'
  else if Pos('Can not log in to PostgreSQL', Msg) > 0 then
    Result := 'كلمة سر المستخدم postgres غلط. شغّل التسطيب تاني واكتبها صح.'
  else if Pos('2 GB free', Msg) > 0 then
    Result := 'لازم يبقى فيه 2 جيجا فاضيين على الأقل على C:. فضّي مساحة وسطّب تاني.'
  else if Pos('PostgreSQL installer failed', Msg) > 0 then
    Result := 'برنامج تسطيب PostgreSQL وقف. التفاصيل في الملف install-postgresql.log في فولدر TEMP.'
  else
    Result := 'التسطيب وقف قبل ما يخلص.';
end;

procedure ShowFailure(const Msg: String);
var
  Text: String;
  Code: Integer;
begin
  Text := ArabicReason(Msg);
  if FileExists(EnvFile) and (Pos('already installed', Msg) = 0) then
    Text := Text + NL + NL + 'الإعدادات اتكتبت قبل ما التسطيب يقف: متشغّلش التسطيب تاني. ' +
      'كمّل بالخطوات اللي في دليل التسطيب (القسم 9).';
  if Msg <> '' then
    Text := Text + NL + NL + 'رسالة التسطيب: ' + Msg;
  Text := Text + NL + NL + 'التفاصيل في: ' + LogsDir + '\install-*.log' + NL + NL + 'تفتح فولدر اللوجات دلوقتي؟';
  if (SuppressibleMsgBox(Text, mbError, MB_YESNO, IDNO) = IDYES) and DirExists(LogsDir) then
    ShellExec('open', LogsDir, '', '', SW_SHOWNORMAL, ewNoWait, Code);
end;

procedure AddLink(const LinkFile, Description, Target, Params: String);
begin
  try
    CreateShellLink(LinkFile, Description, Target, Params, '{#AppRoot}', IconFile, 0, SW_SHOWNORMAL);
  except
    Log('Shortcut failed: ' + LinkFile + ': ' + GetExceptionMessage);
  end;
end;

procedure CreateShortcuts;
var
  Url, Backup: String;
begin
  Url := '[InternetShortcut]' + NL + 'URL={#AppUrl}' + NL + 'IconFile=' + IconFile + NL + 'IconIndex=0' + NL;
  { replaces install.ps1's own desktop shortcut }
  DeleteFile(ExpandConstant('{commondesktop}\DrBa7r ERP.url'));
  SaveStringToFile(ExpandConstant('{commondesktop}\AXON.url'), Url, False);

  ForceDirectories(StartMenuFolder);
  SaveStringToFile(StartMenuFolder + '\AXON.url', Url, False);
  { backup-now.ps1 needs an Administrator PowerShell: this one asks Windows for it (UAC) }
  Backup := '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "Start-Process -FilePath ''' +
    PowerShellExe + ''' -Verb RunAs -ArgumentList ''-NoProfile -ExecutionPolicy Bypass -NoExit -File ' +
    BackupScript + '''"';
  AddLink(StartMenuFolder + '\نسخة احتياطية دلوقتي.lnk', 'خد نسخة احتياطية من بيانات AXON دلوقتي', PowerShellExe, Backup);
  if FileExists(GuideFile) then
    AddLink(StartMenuFolder + '\دليل التسطيب.lnk', 'دليل تسطيب AXON', ExpandConstant('{win}\notepad.exe'), '"' + GuideFile + '"');
end;

procedure SetWorking(Working: Boolean);
begin
  if Working then
  begin
    WizardForm.StatusLabel.Caption := 'جاري تسطيب AXON وقاعدة البيانات… ممكن ياخد من 5 لـ 15 دقيقة، متقفلش الشاشة';
    WizardForm.FilenameLabel.Caption := 'متطفّيش الجهاز لحد ما التسطيب يخلص.';
    WizardForm.ProgressGauge.Style := npbstMarquee;
    WizardForm.CancelButton.Enabled := False;
  end
  else
  begin
    WizardForm.ProgressGauge.Style := npbstNormal;
    WizardForm.ProgressGauge.Position := WizardForm.ProgressGauge.Max;
    WizardForm.FilenameLabel.Caption := '';
  end;
end;

procedure RunInstaller;
var
  SecretFile, ResultFile, Params: String;
  Secrets, Lines: TArrayOfString;
  Code: Integer;
  Started: Boolean;
begin
  SecretFile := ExpandConstant('{tmp}\axon-secret.txt');
  ResultFile := ExpandConstant('{tmp}\axon-result.txt');

  // The passwords never go on a command line: a file in Setup's temp folder (this user only),
  // deleted by run-install.ps1 the moment it is read (and here again).
  SetArrayLength(Secrets, 2);
  Secrets[0] := PasswordEdit.Text;
  Secrets[1] := '';
  if PgInstalled then
    Secrets[1] := PgPage.Values[0];
  if not SaveStringsToUTF8FileWithoutBOM(SecretFile, Secrets, False) then
  begin
    Secrets[0] := '';
    Secrets[1] := '';
    InstallState := STATE_FAILED;
    ShowFailure('Could not write a temp file in ' + ExpandConstant('{tmp}'));
    Exit;
  end;
  Secrets[0] := '';
  Secrets[1] := '';

  Params := '-NoProfile -NonInteractive -ExecutionPolicy Bypass -File ' + QuotePath(SetupFolder + '\run-install.ps1') +
    ' -PasswordFile ' + QuotePath(SecretFile) +
    ' -ResultFile ' + QuotePath(ResultFile) +
    ' -AdminUsername ' + QuotePath(Trim(NameEdit.Text)) +
    ' -PostgresInstaller ' + QuotePath(SetupFolder + '\{#PgInstallerName}') +
    ' -Package ' + QuotePath(SetupFolder + '\package');
  { an empty value is never passed: run-install.ps1 sends '' to install.ps1 by itself }
  if Trim(BackupEdit.Text) <> '' then
    Params := Params + ' -BackupCopyDir ' + QuotePath(Trim(BackupEdit.Text));
  if NetworkCheck.Checked then
    Params := Params + ' -AllowNetwork';

  SetWorking(True);
  try
    { Exec keeps the wizard responsive (the marquee moves) while it waits }
    Started := Exec(PowerShellExe, Params, SetupFolder, SW_HIDE, ewWaitUntilTerminated, Code);
  finally
    DeleteFile(SecretFile);
    SetWorking(False);
    PasswordEdit.Text := '';
    ConfirmEdit.Text := '';
    PgPage.Values[0] := '';
  end;

  if not Started then
  begin
    InstallState := STATE_FAILED;
    ShowFailure('PowerShell did not start: ' + SysErrorMessage(Code));
    Exit;
  end;

  SetArrayLength(Lines, 0);
  if LoadStringsFromFile(ResultFile, Lines) then
    DeleteFile(ResultFile);
  InstallMessage := FindInstallMessage(Lines);

  if Code = 0 then
    InstallState := STATE_OK
  else if OutputHas(Lines, 'The system is installed and running') then
    InstallState := STATE_WARNING
  else
    InstallState := STATE_FAILED;

  if InstallState = STATE_FAILED then
  begin
    ShowFailure(InstallMessage);
    Exit;
  end;

  CreateShortcuts;
  DelTree(SetupFolder, True, True, True);
  RemoveDir(ExpandConstant('{commonappdata}\AXON'));
  if InstallState = STATE_WARNING then
    SuppressibleMsgBox('AXON اتسطّب وشغال، بس آخر خطوة (أول نسخة احتياطية أو حاجة زيها) موقعتش. ' +
      'كمّلها بإيدك من دليل التسطيب (القسم 9).' + NL + NL + 'رسالة التسطيب: ' + InstallMessage,
      mbInformation, MB_OK, IDOK);
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then
    RunInstaller;
end;

function InstallSucceeded: Boolean;
begin
  Result := (InstallState = STATE_OK) or (InstallState = STATE_WARNING);
end;

procedure CurPageChanged(CurPageID: Integer);
begin
  if CurPageID <> wpFinished then
    Exit;
  if InstallState = STATE_FAILED then
  begin
    WizardForm.FinishedHeadingLabel.Caption := 'AXON متسطبش';
    WizardForm.FinishedLabel.Caption := 'التسطيب وقف قبل ما يخلص، ومفيش اختصارات اتعملت. ' +
      'السبب في الرسالة اللي ظهرت، والتفاصيل في ' + LogsDir + '.' + NL + NL +
      'ملفات التسطيب المؤقتة لسه في ' + SetupFolder + ': بتتشال لما تشيل AXON من الإعدادات > التطبيقات.';
    WizardForm.AdjustLabelHeight(WizardForm.FinishedLabel);
    { no «افتح AXON دلوقتي» after a failure (its Check says so too) }
    WizardForm.RunList.Visible := False;
  end
  else if InstallState = STATE_WARNING then
  begin
    WizardForm.FinishedLabel.Caption := 'AXON اتسطّب وشغال، بس فيه خطوة أخيرة محتاجة تتعمل بإيدك (دليل التسطيب، القسم 9). ' +
      'افتحه من اختصار AXON على سطح المكتب.';
    WizardForm.AdjustLabelHeight(WizardForm.FinishedLabel);
  end;
end;

{ ---------- uninstall ---------- }

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  Code: Integer;
begin
  if CurUninstallStep <> usUninstall then
    Exit;
  { the service only: uninstall.ps1 keeps the database, the settings and the backups }
  if not FileExists(UninstallScript) then
    Exit;
  if not Exec(PowerShellExe, '-NoProfile -NonInteractive -ExecutionPolicy Bypass -File "' + UninstallScript + '"',
    '', SW_HIDE, ewWaitUntilTerminated, Code) or (Code <> 0) then
  begin
    if not UninstallSilent then
      MsgBox('خدمة AXON متشالتش. شوف ' + LogsDir + '\uninstall-*.log، أو شغّل ' + UninstallScript +
        ' من PowerShell كـ Administrator.', mbError, MB_OK);
  end;
end;
