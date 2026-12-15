# Shared local GitHub Releases client; requires only Windows PowerShell.
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$script:ReleaseRepo = 'evelynrose20/Rose-Veil-Launcher'
$script:ReleaseHeaders = $null
function Invoke-ReleaseApi {
 param([string]$Method,[string]$Path,$Body=$null,[switch]$AllowMissing)
 $uri = "https://api.github.com/repos/$script:ReleaseRepo"; if ($Path) {$uri += "/$Path"}
 $params = @{Uri=$uri;Method=$Method;Headers=$script:ReleaseHeaders;ErrorAction='Stop';TimeoutSec=120}
 if ($null -ne $Body) { $params.ContentType='application/json';$params.Body=($Body | ConvertTo-Json -Depth 12 -Compress) }
 try { Invoke-RestMethod @params } catch {
   $response=$_.Exception.Response
   if ($AllowMissing -and $null -ne $response -and [int]$response.StatusCode -eq 404) { return $null }
   throw "GitHub API $Method $Path failed: $($_.Exception.Message) $($_.ErrorDetails.Message)"
 }
}
function Confirm-ReleaseAccess {
 $secret=$env:NOCTURNE_RELEASE_TOKEN
 if ([string]::IsNullOrWhiteSpace($secret)) {
   $dir=Join-Path $env:LOCALAPPDATA 'NocturnePublishing'
   $file=Join-Path $dir 'release-token.dpapi'
   if (Test-Path -LiteralPath $file) {
     try {
       # Set-Content writes a trailing newline; DPAPI expects the hexadecimal blob alone.
       $encrypted=[System.IO.File]::ReadAllText($file).Trim().Trim([char]0xFEFF).Trim()
       if ($encrypted -notmatch '^[0-9a-fA-F]+$' -or ($encrypted.Length % 2) -ne 0) { throw 'Saved encrypted credential has an unexpected format.' }
       $secure=ConvertTo-SecureString -String $encrypted -ErrorAction Stop
       $ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
       try { $secret=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
     } catch {
       throw "Cannot decrypt the saved release token. The original file has been preserved. Run under the Windows account that saved it. Details: $($_.Exception.Message)"
     }
   } else {
     Write-Host 'Use a fine-grained GitHub token with Contents: Read and write for Rose-Veil-Launcher.'
     Write-Host 'Create one at https://github.com/settings/personal-access-tokens/new'
     $secure=Read-Host 'GitHub release token (hidden)' -AsSecureString
     $ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
     try {$secret=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)}
     $saveToken=$true
   }
 }
 if ([string]::IsNullOrWhiteSpace($secret)) { throw 'A release token is required for public publishing.' }
 $script:ReleaseHeaders=@{Authorization="Bearer $($secret.Trim())";Accept='application/vnd.github+json';'X-GitHub-Api-Version'='2022-11-28';'User-Agent'='NocturneLocalPublisher'}
 $repoInfo=Invoke-ReleaseApi GET ''
 # Some fine-grained credentials do not return a permissions object; creation still requires Contents write.
 if ($null -ne $repoInfo.permissions -and !$repoInfo.permissions.push) { throw 'Token lacks write access to Rose-Veil-Launcher.' }
 if ($saveToken) { New-Item -ItemType Directory -Path $dir -Force | Out-Null; $encrypted=ConvertFrom-SecureString -SecureString $secure; [System.IO.File]::WriteAllText($file,$encrypted,[System.Text.Encoding]::ASCII); Write-Host 'Token saved encrypted for your Windows account.' }
}
function Get-Release($Tag) { Invoke-ReleaseApi GET "releases/tags/$Tag" -AllowMissing }
function Assert-NewTag($Tag) {
 if ($null -ne (Get-Release $Tag) -or $null -ne (Invoke-ReleaseApi GET "git/ref/tags/$Tag" -AllowMissing)) { throw "Release or tag $Tag already exists. Choose a new version." }
}
function New-DraftRelease($Tag,$Title,$Notes) {
 Invoke-ReleaseApi POST 'releases' @{tag_name=$Tag;target_commitish='main';name=$Title;body=$Notes;draft=$true;prerelease=$false;make_latest='false'}
}
function Publish-Release($Release,[bool]$Latest) {
 $flag=if($Latest){'true'}else{'false'}
 Invoke-ReleaseApi PATCH "releases/$($Release.id)" @{draft=$false;make_latest=$flag}
}
function Send-ReleaseAsset($Release,$File,[string]$Name='') {
 $item=Get-Item -LiteralPath $File -ErrorAction Stop
 if (!$Name) {$Name=$item.Name}
 $encoded=[Uri]::EscapeDataString($Name)
 $releaseId=[string]$Release.id
 if ($releaseId -notmatch '^\d+
 Write-Host "Uploading $Name ($([Math]::Round($item.Length/1MB,2)) MiB)"
 try { $asset=Invoke-RestMethod -Uri $uri -Method Post -Headers $script:ReleaseHeaders -ContentType 'application/octet-stream' -InFile $item.FullName -TimeoutSec 1800 -ErrorAction Stop } catch { throw "Upload failed for $Name. Draft retained. $($_.Exception.Message) $($_.ErrorDetails.Message)" }
 if ($asset.state -ne 'uploaded' -or [long]$asset.size -ne $item.Length) { throw "Upload verification failed for $Name." }
 return $asset
}
function Update-DominionFeed($Manifest) {
 $feed=Get-Release 'dominion-current'
 if (!$feed) { $feed=New-DraftRelease 'dominion-current' 'Dominion update feed' 'Nocturne game manifest.';Send-ReleaseAsset $feed $Manifest | Out-Null;Publish-Release $feed $false | Out-Null;return }
 # Upload and verify replacement before removing old manifest; minimize the feed gap.
 $tempName='dominion-manifest-'+[Guid]::NewGuid().ToString('N')+'.json'
 $new=Send-ReleaseAsset $feed $Manifest $tempName
 $old=@($feed.assets | Where-Object {$_.name -eq 'dominion-manifest.json'})
 foreach($asset in $old) { Invoke-ReleaseApi DELETE "releases/assets/$($asset.id)" | Out-Null }
 Invoke-ReleaseApi PATCH "releases/assets/$($new.id)" @{name='dominion-manifest.json'} | Out-Null
}
) { throw 'Expected exactly one numeric release ID. No upload attempted.' }
 $uploadBase=([string]$Release.upload_url).Split('{')[0]
 $expectedBase="https://uploads.github.com/repos/$script:ReleaseRepo/releases/$releaseId/assets"
 if ($uploadBase -ne $expectedBase) { throw "Unexpected upload endpoint for release $releaseId. No upload attempted." }
 $uri=$uploadBase+'?name='+$encoded
 Write-Host "Uploading $Name ($([Math]::Round($item.Length/1MB,2)) MiB)"
 try { $asset=Invoke-RestMethod -Uri $uri -Method Post -Headers $script:ReleaseHeaders -ContentType 'application/octet-stream' -InFile $item.FullName -TimeoutSec 1800 -ErrorAction Stop } catch { throw "Upload failed for $Name. Draft retained. $($_.Exception.Message) $($_.ErrorDetails.Message)" }
 if ($asset.state -ne 'uploaded' -or [long]$asset.size -ne $item.Length) { throw "Upload verification failed for $Name." }
 return $asset
}
function Update-DominionFeed($Manifest) {
 $feed=Get-Release 'dominion-current'
 if (!$feed) { $feed=New-DraftRelease 'dominion-current' 'Dominion update feed' 'Nocturne game manifest.';Send-ReleaseAsset $feed $Manifest | Out-Null;Publish-Release $feed $false | Out-Null;return }
 # Upload and verify replacement before removing old manifest; minimize the feed gap.
 $tempName='dominion-manifest-'+[Guid]::NewGuid().ToString('N')+'.json'
 $new=Send-ReleaseAsset $feed $Manifest $tempName
 $old=@($feed.assets | Where-Object {$_.name -eq 'dominion-manifest.json'})
 foreach($asset in $old) { Invoke-ReleaseApi DELETE "releases/assets/$($asset.id)" | Out-Null }
 Invoke-ReleaseApi PATCH "releases/assets/$($new.id)" @{name='dominion-manifest.json'} | Out-Null
}
