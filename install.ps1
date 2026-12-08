# PERPLEX Studio Cross-Agent Installer (PowerShell 5.1+ and 7+)
# Works BOTH via `irm https://raw.githubusercontent.com/pjgrspe/perplex-studio/main/install.ps1 | iex`
# AND locally via `.\install.ps1 [-Scope Project|Global] [-TargetDir PATH] [-WithRemotion] [-ForceRemotion]`
# Re-running is upgrade-safe: skill files are refreshed, content-studio/brand/ is never touched, and existing
# remotion/ files (which you may have customized) are preserved unless you pass -ForceRemotion.

$ErrorActionPreference = "Stop"

$Scope = if ($env:PERPLEX_SCOPE) { $env:PERPLEX_SCOPE } else { "Project" }
$TargetDir = (Get-Location).Path
$WithRemotion = ($env:PERPLEX_WITH_REMOTION -eq "1" -or $env:PERPLEX_WITH_REMOTION -eq "true")
$ForceRemotion = $false

for ($i = 0; $i -lt $args.Count; $i++) {
    switch -Regex ([string]$args[$i]) {
        '^-Scope$'         { if ($i + 1 -lt $args.Count) { $Scope = [string]$args[++$i] } }
        '^-TargetDir$'     { if ($i + 1 -lt $args.Count) { $TargetDir = [string]$args[++$i] } }
        '^-WithRemotion$'  { $WithRemotion = $true }
        '^-ForceRemotion$' { $WithRemotion = $true; $ForceRemotion = $true }
        '^-h$|^--help$' {
            Write-Host "Usage: install.ps1 [-Scope Project|Global] [-TargetDir PATH] [-WithRemotion] [-ForceRemotion]"
            return
        }
    }
}

if ($Scope -notin @("Project", "Global")) {
    throw "Invalid -Scope '$Scope'. Expected 'Project' or 'Global'."
}

$RepoRawBase = "https://raw.githubusercontent.com/pjgrspe/perplex-studio/main"
$SkillName = "perplex-studio"

$SkillFiles = @(
    "SKILL.md",
    "scripts/absorb-brand.mjs",
    "scripts/studio-picker.mjs",
    "scripts/validate-campaign.mjs",
    "scripts/render-campaign.mjs",
    "scripts/detect-engines.mjs",
    "scripts/studio-sfx.mjs",
    "scripts/studio-film.mjs",
    "scripts/engine/browser.mjs",
    "scripts/engine/bundle.mjs",
    "scripts/engine/chrome.mjs",
    "scripts/engine/ffmpeg.mjs",
    "scripts/engine/frames.mjs",
    "scripts/engine/mix.mjs",
    "scripts/engine/preview.mjs",
    "scripts/engine/render.mjs",
    "scripts/engine/runtime/host.tsx",
    "scripts/engine/runtime/index.tsx",
    "scripts/engine/runtime/math.mjs",
    "scripts/engine/server.mjs",
    "scripts/studio-voice.mjs",
    "scripts/studio-beat.mjs",
    "scripts/studio_voice.py",
    "scripts/visual-critic.mjs",
    "scripts/film-qa.mjs",
    "references/design-philosophy.md",
    "references/motion-choreography.md",
    "references/film-kit.md",
    "references/motion-craft.md",
    "references/layout-craft.md",
    "references/lessons.md",
    "references/lessons-archive.md",
    "references/spatial-3d.md",
    "references/ai-cinema.md",
    "references/engine-adapters.md",
    "references/role-taste.md",
    "references/brand-file-schema.md",
    "references/campaign-schema.md",
    "references/role-strategist.md",
    "references/role-creative.md",
    "references/role-copywriter.md",
    "references/role-visuals.md",
    "references/role-editor.md",
    "references/role-web-app.md",
    "references/role-funnel.md",
    "templates/beat/kit.json",
    "templates/beat/example-trap.mjs",
    "templates/voices/voices.json",
    "templates/voices/june.wav",
    "templates/voices/wes.wav",
    "templates/film/package.json",
    "templates/film/tsconfig.json",
    "templates/film/types/perplex-frames/index.d.ts",
    "templates/film/types/perplex-frames/math.d.ts",
    "templates/film/types/perplex-frames/package.json",
    "templates/film/public/fonts/IBMPlexMono-400.woff2",
    "templates/film/public/fonts/IBMPlexMono-500.woff2",
    "templates/film/public/fonts/IBMPlexMono-600.woff2",
    "templates/film/public/fonts/InstrumentSerif-400.woff2",
    "templates/film/public/fonts/InstrumentSerif-400i.woff2",
    "templates/film/public/fonts/Inter-400.woff2",
    "templates/film/public/fonts/Inter-500.woff2",
    "templates/film/public/fonts/Inter-600.woff2",
    "templates/film/public/fonts/InterTight-600.woff2",
    "templates/film/public/fonts/InterTight-700.woff2",
    "templates/film/src/index.ts",
    "templates/film/src/Root.tsx",
    "templates/film/src/studio/BroadcastTrailer16x9.tsx",
    "templates/film/src/studio/contact-sheet.tsx",
    "templates/film/src/studio/EditorialChrome.tsx",
    "templates/film/src/studio/fonts.tsx",
    "templates/film/src/studio/FoodPromoTemplates.tsx",
    "templates/film/src/studio/motion.tsx",
    "templates/film/src/studio/ProofWidgets.tsx",
    "templates/film/src/studio/ShowcaseStyleTemplates.tsx",
    "templates/film/src/studio/SlideRenderer.tsx",
    "templates/film/src/studio/Stage3D.tsx",
    "templates/film/src/studio/StudioCompositions.tsx",
    "templates/film/src/studio/types.ts",
    "templates/film/src/showcase/examples.ts",
    "templates/film/src/showcase/ExamplesRoot.tsx",
    "templates/film/src/showcase/shared.tsx",
    "templates/film/src/showcase/Tessel.tsx",
    "templates/film/src/showcase/Pelloway.tsx",
    "templates/film/src/showcase/Sandlark.tsx",
    "templates/film/src/showcase/Spokewell.tsx",
    "templates/film/src/showcase/Oro.tsx",
    "templates/film/src/showcase/Ferro.tsx",
    "templates/film/src/showcase/Veyra.tsx",
    "templates/film/public/showcase/tessel/audio-cues.json",
    "templates/film/public/showcase/tessel/layer.mjs",
    "templates/film/public/showcase/pelloway/audio-cues.json",
    "templates/film/public/showcase/pelloway/voiceover.json",
    "templates/film/public/showcase/sandlark/audio-cues.json",
    "templates/film/public/showcase/sandlark/bricolage-800.woff2",
    "templates/film/public/showcase/sandlark/voiceover.json",
    "templates/film/public/showcase/spokewell/audio-cues.json",
    "templates/film/public/showcase/spokewell/bike.js",
    "templates/film/public/showcase/spokewell/film.js",
    "templates/film/public/showcase/spokewell/layer.mjs",
    "templates/film/public/showcase/spokewell/set.html",
    "templates/film/public/showcase/spokewell/street.js",
    "templates/film/public/showcase/spokewell/tilt-warp.woff2",
    "templates/film/public/showcase/ferro/audio-cues.json",
    "templates/film/public/showcase/ferro/layer.mjs",
    "templates/film/public/showcase/veyra/drop.jpg",
    "templates/film/public/showcase/veyra/low.jpg",
    "templates/film/public/showcase/veyra/macro.jpg",
    "templates/film/public/showcase/veyra/shop.jpg",
    "templates/film/public/showcase/veyra/turntable.mp4",
    "templates/threejs-studio/index.html",
    "templates/threejs-studio/glass-bottle.html",
    "templates/threejs-studio/vendor/three.js",
    "templates/blender-studio/studio_stage.py",
    "templates/cinema/shot-sheet.example.json"
)

$RemotionFiles = @(
    "remotion/package.json",
    "remotion/tsconfig.json",
    "remotion/types/perplex-frames/index.d.ts",
    "remotion/types/perplex-frames/math.d.ts",
    "remotion/types/perplex-frames/package.json",
    "remotion/public/fonts/InstrumentSerif-400.woff2",
    "remotion/public/fonts/InstrumentSerif-400i.woff2",
    "remotion/public/fonts/InterTight-600.woff2",
    "remotion/public/fonts/InterTight-700.woff2",
    "remotion/public/fonts/Inter-400.woff2",
    "remotion/public/fonts/Inter-500.woff2",
    "remotion/public/fonts/Inter-600.woff2",
    "remotion/public/fonts/IBMPlexMono-400.woff2",
    "remotion/public/fonts/IBMPlexMono-500.woff2",
    "remotion/public/fonts/IBMPlexMono-600.woff2",
    "remotion/src/index.ts",
    "remotion/src/Root.tsx",
    "remotion/src/studio/fonts.tsx",
    "remotion/src/studio/types.ts",
    "remotion/src/studio/motion.tsx",
    "remotion/src/studio/Stage3D.tsx",
    "remotion/src/studio/contact-sheet.tsx",
    "remotion/src/studio/EditorialChrome.tsx",
    "remotion/src/studio/FoodPromoTemplates.tsx",
    "remotion/src/studio/ShowcaseStyleTemplates.tsx",
    "remotion/src/studio/BroadcastTrailer16x9.tsx",
    "remotion/src/studio/ProofWidgets.tsx",
    "remotion/src/studio/SlideRenderer.tsx",
    "remotion/src/studio/StudioCompositions.tsx"
)

$LocalRoot = if ($PSScriptRoot -and (Test-Path -LiteralPath (Join-Path $PSScriptRoot ".agents\skills\$SkillName\SKILL.md"))) {
    $PSScriptRoot
} else {
    $null
}

function Install-StudioFile {
    param(
        [string]$RepoRelativePath,
        [string]$DestinationPath,
        [bool]$AllowOverwrite = $true
    )

    # -LiteralPath everywhere: paths containing [ ] are wildcard patterns to -Path.
    if ((Test-Path -LiteralPath $DestinationPath) -and -not $AllowOverwrite) {
        Write-Host "  [skip] $DestinationPath already exists (preserved)" -ForegroundColor Yellow
        return
    }

    $parent = Split-Path -Parent $DestinationPath
    if ($parent -and -not (Test-Path -LiteralPath $parent)) {
        [void][System.IO.Directory]::CreateDirectory($parent)
    }

    if ($LocalRoot) {
        $src = Join-Path $LocalRoot ($RepoRelativePath -replace "/", "\")
        # Installing into the clone itself: source IS the destination, and Copy-Item would throw.
        if ([System.IO.Path]::GetFullPath($src) -ieq [System.IO.Path]::GetFullPath($DestinationPath)) {
            Write-Host "  [same] $DestinationPath" -ForegroundColor DarkGray
            return
        }
        Copy-Item -Force -LiteralPath $src -Destination $DestinationPath
    } else {
        $url = "$RepoRawBase/$RepoRelativePath"
        Invoke-WebRequest -Uri $url -OutFile $DestinationPath -UseBasicParsing
    }

    Write-Host "  [ok]   $DestinationPath" -ForegroundColor Green
}

function Install-SkillToDir {
    param([string]$SkillRootDir)

    foreach ($rel in $SkillFiles) {
        $repoPath = ".agents/skills/$SkillName/$rel"
        $destPath = Join-Path $SkillRootDir ($rel -replace "/", "\")
        Install-StudioFile -RepoRelativePath $repoPath -DestinationPath $destPath -AllowOverwrite $true
    }
}

Write-Host "Installing PERPLEX Studio (/perplex-studio) - Scope: $Scope..." -ForegroundColor Cyan

if ($Scope -eq "Project") {
    if (-not (Test-Path -LiteralPath $TargetDir -PathType Container)) {
        throw "Target directory not found: $TargetDir"
    }
    $resolvedTarget = (Resolve-Path -LiteralPath $TargetDir).ProviderPath

    Install-SkillToDir -SkillRootDir (Join-Path $resolvedTarget ".agents\skills\$SkillName")
    Install-SkillToDir -SkillRootDir (Join-Path $resolvedTarget ".claude\skills\$SkillName")
    Install-StudioFile -RepoRelativePath ".claude/commands/studio.md" -DestinationPath (Join-Path $resolvedTarget ".claude\commands\studio.md") -AllowOverwrite $true

    Install-StudioFile -RepoRelativePath "content-studio/scripts/absorb-brand.mjs" -DestinationPath (Join-Path $resolvedTarget "content-studio\scripts\absorb-brand.mjs") -AllowOverwrite $true
    Install-StudioFile -RepoRelativePath "content-studio/scripts/validate-campaign.mjs" -DestinationPath (Join-Path $resolvedTarget "content-studio\scripts\validate-campaign.mjs") -AllowOverwrite $true
    Install-StudioFile -RepoRelativePath "content-studio/scripts/render-campaign.mjs" -DestinationPath (Join-Path $resolvedTarget "content-studio\scripts\render-campaign.mjs") -AllowOverwrite $true
    Install-StudioFile -RepoRelativePath "content-studio/scripts/studio-picker.mjs" -DestinationPath (Join-Path $resolvedTarget "content-studio\scripts\studio-picker.mjs") -AllowOverwrite $true
    Install-StudioFile -RepoRelativePath "content-studio/scripts/detect-engines.mjs" -DestinationPath (Join-Path $resolvedTarget "content-studio\scripts\detect-engines.mjs") -AllowOverwrite $true
    Install-StudioFile -RepoRelativePath "content-studio/scripts/studio-sfx.mjs" -DestinationPath (Join-Path $resolvedTarget "content-studio\scripts\studio-sfx.mjs") -AllowOverwrite $true
    Install-StudioFile -RepoRelativePath "content-studio/scripts/studio-voice.mjs" -DestinationPath (Join-Path $resolvedTarget "content-studio\scripts\studio-voice.mjs") -AllowOverwrite $true
    Install-StudioFile -RepoRelativePath "content-studio/scripts/studio-beat.mjs" -DestinationPath (Join-Path $resolvedTarget "content-studio\scripts\studio-beat.mjs") -AllowOverwrite $true
    Install-StudioFile -RepoRelativePath "content-studio/scripts/studio-film.mjs" -DestinationPath (Join-Path $resolvedTarget "content-studio\scripts\studio-film.mjs") -AllowOverwrite $true
    Install-StudioFile -RepoRelativePath "content-studio/scripts/visual-critic.mjs" -DestinationPath (Join-Path $resolvedTarget "content-studio\scripts\visual-critic.mjs") -AllowOverwrite $true
    Install-StudioFile -RepoRelativePath "content-studio/scripts/film-qa.mjs" -DestinationPath (Join-Path $resolvedTarget "content-studio\scripts\film-qa.mjs") -AllowOverwrite $true

    # Leave content-studio/brand/ clean (zero pre-baked branding) so /perplex-studio absorb or /perplex-studio init locks YOUR brand
    $brandDir = Join-Path $resolvedTarget "content-studio\brand"
    if (-not (Test-Path -LiteralPath $brandDir)) {
        [void][System.IO.Directory]::CreateDirectory($brandDir)
    }

    if ($WithRemotion) {
        foreach ($rel in $RemotionFiles) {
            Install-StudioFile -RepoRelativePath $rel -DestinationPath (Join-Path $resolvedTarget ($rel -replace "/", "\")) -AllowOverwrite $ForceRemotion
        }
    }

    Write-Host ""
    Write-Host "Done! Installed /perplex-studio into $resolvedTarget (clean white-label workspace)" -ForegroundColor Cyan
    Write-Host "  Existing repo? Run '/perplex-studio absorb' (or 'node .agents/skills/perplex-studio/scripts/absorb-brand.mjs . --open-picker') to preserve your brand."
    Write-Host "  New brand?     Run '/perplex-studio init' (or 'node .agents/skills/perplex-studio/scripts/studio-picker.mjs') to lock a fresh direction."
    if ($WithRemotion) {
        Write-Host "  Film kit: run 'node .agents/skills/perplex-studio/scripts/studio-film.mjs start' to enable PNG/MP4/Reel/16:9 rendering with PERPLEX Render."
        if (-not $ForceRemotion) {
            Write-Host "  Existing remotion/ files were preserved. Pass -ForceRemotion to overwrite them with the latest starter."
        }
    } else {
        Write-Host "  Tip: pass -WithRemotion (or set PERPLEX_WITH_REMOTION=1) to also install the film starter templates (the remotion/ folder; rendered by PERPLEX Render)."
    }
} else {
    $agySkillDir = Join-Path $HOME ".gemini\config\skills\$SkillName"
    $claudeSkillDir = Join-Path $HOME ".claude\skills\$SkillName"
    $claudeCmdPath = Join-Path $HOME ".claude\commands\studio.md"
    $codexSkillDir = Join-Path $HOME ".codex\skills\$SkillName"

    Install-SkillToDir -SkillRootDir $agySkillDir
    Install-SkillToDir -SkillRootDir $claudeSkillDir
    Install-SkillToDir -SkillRootDir $codexSkillDir
    Install-StudioFile -RepoRelativePath ".claude/commands/studio.md" -DestinationPath $claudeCmdPath -AllowOverwrite $true

    Write-Host ""
    Write-Host "Done! Installed /perplex-studio globally:" -ForegroundColor Cyan
    Write-Host "  Antigravity / Gemini: $agySkillDir"
    Write-Host "  Claude Code:          $claudeSkillDir (+ /perplex-studio command)"
    Write-Host "  Codex:                $codexSkillDir"
}
