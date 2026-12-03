# PERPLEX Studios Cross-Agent Installer (PowerShell 5.1+ and 7+)
# Works BOTH via `irm https://raw.githubusercontent.com/pjgrspe/perplex-studio/main/install.ps1 | iex`
# AND locally via `.\install.ps1 [-Scope Project|Global] [-TargetDir PATH] [-WithRemotion] [-Force]`

$ErrorActionPreference = "Stop"

$Scope = if ($env:PERPLEX_SCOPE) { $env:PERPLEX_SCOPE } else { "Project" }
$TargetDir = (Get-Location).Path
$WithRemotion = ($env:PERPLEX_WITH_REMOTION -eq "1" -or $env:PERPLEX_WITH_REMOTION -eq "true")
$Force = ($env:PERPLEX_FORCE -eq "1" -or $env:PERPLEX_FORCE -eq "true")

for ($i = 0; $i -lt $args.Count; $i++) {
    switch -Regex ([string]$args[$i]) {
        '^-Scope$'        { if ($i + 1 -lt $args.Count) { $Scope = [string]$args[++$i] } }
        '^-TargetDir$'    { if ($i + 1 -lt $args.Count) { $TargetDir = [string]$args[++$i] } }
        '^-WithRemotion$' { $WithRemotion = $true }
        '^-Force$'        { $Force = $true }
        '^-h$|^--help$' {
            Write-Host "Usage: install.ps1 [-Scope Project|Global] [-TargetDir PATH] [-WithRemotion] [-Force]"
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
    "references/role-taste.md",
    "references/brand-file-schema.md",
    "references/role-strategist.md",
    "references/role-creative.md",
    "references/role-copywriter.md",
    "references/role-visuals.md",
    "references/role-editor.md",
    "references/role-web-app.md",
    "references/role-funnel.md"
)

$RemotionFiles = @(
    "remotion/package.json",
    "remotion/tsconfig.json",
    "remotion/public/brand/perplex-logo-ink.png",
    "remotion/public/brand/perplex-logo-light.png",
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
    "remotion/src/studio/EditorialChrome.tsx",
    "remotion/src/studio/FoodPromoTemplates.tsx",
    "remotion/src/studio/ShowcaseStyleTemplates.tsx",
    "remotion/src/studio/ProofWidgets.tsx",
    "remotion/src/studio/SlideRenderer.tsx",
    "remotion/src/studio/StudioCompositions.tsx"
)

$LocalRoot = if ($PSScriptRoot -and (Test-Path (Join-Path $PSScriptRoot ".agents\skills\$SkillName\SKILL.md"))) {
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

    if ((Test-Path $DestinationPath) -and -not $AllowOverwrite) {
        Write-Host "  [skip] $DestinationPath already exists (preserved)" -ForegroundColor Yellow
        return
    }

    $parent = Split-Path -Parent $DestinationPath
    if ($parent -and -not (Test-Path $parent)) {
        New-Item -ItemType Directory -Force -Path $parent | Out-Null
    }

    if ($LocalRoot) {
        $src = Join-Path $LocalRoot ($RepoRelativePath -replace "/", "\")
        Copy-Item -Force -Path $src -Destination $DestinationPath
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

Write-Host "Installing PERPLEX Studios (/studio) - Scope: $Scope..." -ForegroundColor Cyan

if ($Scope -eq "Project") {
    $resolvedTarget = (Resolve-Path $TargetDir).Path

    Install-SkillToDir -SkillRootDir (Join-Path $resolvedTarget ".agents\skills\$SkillName")
    Install-SkillToDir -SkillRootDir (Join-Path $resolvedTarget ".claude\skills\$SkillName")
    Install-StudioFile -RepoRelativePath ".claude/commands/studio.md" -DestinationPath (Join-Path $resolvedTarget ".claude\commands\studio.md") -AllowOverwrite $true

    Install-StudioFile -RepoRelativePath "content-studio/scripts/validate-campaign.mjs" -DestinationPath (Join-Path $resolvedTarget "content-studio\scripts\validate-campaign.mjs") -AllowOverwrite $true
    Install-StudioFile -RepoRelativePath "content-studio/scripts/render-campaign.mjs" -DestinationPath (Join-Path $resolvedTarget "content-studio\scripts\render-campaign.mjs") -AllowOverwrite $true
    Install-StudioFile -RepoRelativePath "content-studio/scripts/studio-picker.mjs" -DestinationPath (Join-Path $resolvedTarget "content-studio\scripts\studio-picker.mjs") -AllowOverwrite $true

    Install-StudioFile -RepoRelativePath "content-studio/brand/BRAND.md" -DestinationPath (Join-Path $resolvedTarget "content-studio\brand\BRAND.md") -AllowOverwrite $Force
    Install-StudioFile -RepoRelativePath "content-studio/brand/brand.tokens.json" -DestinationPath (Join-Path $resolvedTarget "content-studio\brand\brand.tokens.json") -AllowOverwrite $Force

    if ($WithRemotion) {
        foreach ($rel in $RemotionFiles) {
            Install-StudioFile -RepoRelativePath $rel -DestinationPath (Join-Path $resolvedTarget ($rel -replace "/", "\")) -AllowOverwrite $true
        }
    }

    Write-Host ""
    Write-Host "Done! Installed PERPLEX Studios into $resolvedTarget" -ForegroundColor Cyan
    Write-Host "  Commands: /studio init | scout | plan | write | assets | render | package | verify | ship"
    if ($WithRemotion) {
        Write-Host "  Remotion: run 'cd remotion && npm install' to enable PNG/MP4/Reel rendering."
    } else {
        Write-Host "  Tip: pass -WithRemotion (or set PERPLEX_WITH_REMOTION=1) to also install Remotion templates."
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
    Write-Host "Done! Installed PERPLEX Studios globally:" -ForegroundColor Cyan
    Write-Host "  Antigravity / Gemini: $agySkillDir"
    Write-Host "  Claude Code:          $claudeSkillDir (+ /studio command)"
    Write-Host "  Codex:                $codexSkillDir"
}
