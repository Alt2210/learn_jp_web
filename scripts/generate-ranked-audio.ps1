param(
    [string]$ScriptFile = 'ranked-listening.json',
    [int]$Rate = -2
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech

$clips = Get-Content -Encoding UTF8 -Raw -LiteralPath (Join-Path $PSScriptRoot $ScriptFile) | ConvertFrom-Json
$directory = Join-Path $PSScriptRoot '../apps/web/public/assets/audio/ranked'
New-Item -ItemType Directory -Force -Path $directory | Out-Null

$voice = [System.Speech.Synthesis.SpeechSynthesizer]::new()
try {
    $japanese = $voice.GetInstalledVoices() | Where-Object {
        $_.Enabled -and $_.VoiceInfo.Culture.Name -eq 'ja-JP'
    } | Select-Object -First 1
    if (!$japanese) { throw 'Install a Japanese Windows speech voice before generating the clips.' }
    $voice.SelectVoice($japanese.VoiceInfo.Name)
    $voice.Rate = $Rate
    $format = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(
        16000,
        [System.Speech.AudioFormat.AudioBitsPerSample]::Eight,
        [System.Speech.AudioFormat.AudioChannel]::Mono
    )
    foreach ($clip in $clips.PSObject.Properties) {
        $path = Join-Path $directory ($clip.Name + '.wav')
        $voice.SetOutputToWaveFile($path, $format)
        $voice.Speak([string]$clip.Value)
        $voice.SetOutputToNull()
    }
} finally {
    $voice.Dispose()
}
