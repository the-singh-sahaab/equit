$ErrorActionPreference='Stop'
$device='emulator-5582'
function Screen {
    $dump = (adb -s $device exec-out uiautomator dump /dev/tty) -join ''
    if ($dump -notmatch '<hierarchy') { throw 'Android view unavailable' }
    if ($dump -match 'resource-id="android:id/aerr_wait".*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"') {
        $x = [int](([int]$Matches[1]+[int]$Matches[3])/2)
        $y = [int](([int]$Matches[2]+[int]$Matches[4])/2)
        adb -s $device shell input tap $x $y | Out-Null
        $dump = (adb -s $device exec-out uiautomator dump /dev/tty) -join ''
    }
    return $dump
}
function Preview($action,$key,$sample) {
    adb -s $device shell am start -W -a "android.intent.action.$action" -t text/plain --es "android.intent.extra.$key" $sample -p local.echoagent
    $xml = Screen
    if (!$xml.Contains($sample)) { throw "Missing $action preview" }
    if ($action -eq 'SEND' -and !$xml.Contains('This is a link')) { throw 'Link warning missing' }
    Write-Output "PASS $action preview; system voice unavailable message: $($xml.Contains('Install an offline English'))"
}
Preview 'SEND' 'TEXT' 'https://example.org/demo'
Preview 'PROCESS_TEXT' 'PROCESS_TEXT' 'SyntheticResponse'
