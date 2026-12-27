$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$cases = (Get-Content -Raw benchmarks/inputs.json | ConvertFrom-Json).PSObject.Properties
$results = foreach ($case in $cases) {
    foreach ($phase in 'cold','warm') {
        for ($i=0; $i -lt 10; $i++) {
            $clock = [Diagnostics.Stopwatch]::StartNew()
            if ($phase -eq 'cold' -or $i -eq 0) {
                $engine = New-Object System.Speech.Synthesis.SpeechSynthesizer
                $engine.SelectVoice('Microsoft David Desktop')
            }
            $load = $clock.Elapsed.TotalMilliseconds
            $out = New-Object IO.MemoryStream
            $engine.SetOutputToWaveStream($out)
            $engine.Speak($case.Value)
            $engine.SetOutputToNull()
            $ms = $clock.Elapsed.TotalMilliseconds - $load
            $wav = $out.ToArray()
            $seconds = ($wav.Length - 46) / [BitConverter]::ToInt32($wav,28)
            if ($seconds -le 0) { throw 'Empty audio' }
            if ($i -eq 0) { [IO.File]::WriteAllBytes("models/David-$($case.Name).wav",$wav) }
            [pscustomobject]@{engine='David';case=$case.Name;phase=$phase;iteration=$i;loadMs=$load;ms=$ms;seconds=$seconds;rtf=$ms/1000/$seconds;peakProcessBytes=(Get-Process -Id $PID).PeakWorkingSet64}
            $out.Dispose()
            if ($phase -eq 'cold' -or $i -eq 9) {$engine.Dispose()}
        }
    }
}
$results | ConvertTo-Json | Set-Content -Encoding ascii benchmarks/native.json
$results | Group-Object phase | ForEach-Object { $_.Group | Measure-Object rtf -Average }
