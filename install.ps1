param(
    [ValidateSet("Project", "Global")]
    [string]$Scope = "Project",

    [string]$TargetDir = (Get-Location).Path,

    [switch]$WithRemotion,

    [switch]$Force
)

$ErrorActionPreference = "Stop"

$RepoRawBase = "https://raw.githubusercontent.com/pjgrspe/perplex-studio/main"
$SkillName = "perplex-studio"

$SkillFiles = @(
    "SKILL.md",
    "references/brand-file-schema.md",
    "references/role-strategist.md",
    "references/role-creative.md",
    "references/role-copywriter.md",
    "references/role-visuals.md",
    "references/role-editor.md",
    "references/role-funnel.md"
)

$RemotionFiles = @(
    "remotion/package.json",
    "remotion/tsconfig.json",
    "remotion/src/index.ts",
    "remotion/src/Root.tsx",
    "remotion/src/studio/types.ts",
    "remotion/src/studio/EditorialChrome.tsx",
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

Write-Host "Installing PERPLEX Studios (/studio) — Scope: $Scope..." -ForegroundColor Cyan

if ($Scope -eq "Project") {
    $resolvedTarget = (Resolve-Path $TargetDir).Path

    Install-SkillToDir -SkillRootDir (Join-Path $resolvedTarget ".agents\skills\$SkillName")
    Install-SkillToDir -SkillRootDir (Join-Path $resolvedTarget ".claude\skills\$SkillName")
    Install-StudioFile -RepoRelativePath ".claude/commands/studio.md" -DestinationPath (Join-Path $resolvedTarget ".claude\commands\studio.md") -AllowOverwrite $true

    # Install mechanical copy linter + renderer scripts
    Install-StudioFile -RepoRelativePath "content-studio/scripts/validate-campaign.mjs" -DestinationPath (Join-Path $resolvedTarget "content-studio\scripts\validate-campaign.mjs") -AllowOverwrite $true
    Install-StudioFile -RepoRelativePath "content-studio/scripts/render-campaign.mjs" -DestinationPath (Join-Path $resolvedTarget "content-studio\scripts\render-campaign.mjs") -AllowOverwrite $true

    # Upgrade-safe: never overwrite user's customized brand files unless -Force
    Install-StudioFile -RepoRelativePath "content-studio/brand/BRAND.md" -DestinationPath (Join-Path $resolvedTarget "content-studio\brand\BRAND.md") -AllowOverwrite $Force.IsPresent
    Install-StudioFile -RepoRelativePath "content-studio/brand/brand.tokens.json" -DestinationPath (Join-Path $resolvedTarget "content-studio\brand\brand.tokens.json") -AllowOverwrite $Force.IsPresent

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
        Write-Host "  Tip: pass -WithRemotion to also install the Remotion carousel & 9:16 reel templates."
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
