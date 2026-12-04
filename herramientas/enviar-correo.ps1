<#
  Crea en Outlook (Windows) el correo de invitación de la web de alérgenos.
  Por defecto SOLO lo abre como borrador para revisarlo; no envía nada.

  Uso (desde la carpeta del repo):
    powershell -ExecutionPolicy Bypass -File herramientas\enviar-correo.ps1 -Para "nombre@cataloniahotels.com"
    ... -Para "a@x.com; b@y.com" -Asunto "Otro asunto"
    ... -SinAdjuntos          # sin el Excel ni el QR
    ... -Enviar               # envía directamente (solo si el usuario lo ha pedido)
#>
param(
  [Parameter(Mandatory=$true)][string]$Para,
  [string]$Asunto = "Probando: los alérgenos del buffet en el móvil de cada cliente",
  [switch]$SinAdjuntos,
  [switch]$Enviar
)

$ErrorActionPreference = "Stop"
$raiz = Split-Path -Parent $PSScriptRoot
$html = Get-Content -Raw -Encoding UTF8 (Join-Path $raiz "correo\invitacion.html")

$outlook = New-Object -ComObject Outlook.Application
$mail = $outlook.CreateItem(0)
$mail.To = $Para
$mail.Subject = $Asunto
$mail.HTMLBody = $html

if (-not $SinAdjuntos) {
  $mail.Attachments.Add((Join-Path $raiz "productos.xlsx")) | Out-Null
  $mail.Attachments.Add((Join-Path $raiz "correo\qr-grande.png")) | Out-Null
}

if ($Enviar) {
  $mail.Send()
  Write-Host "Correo enviado a $Para"
} else {
  $mail.Display()
  Write-Host "Borrador abierto en Outlook para $Para. Revísalo y pulsa Enviar."
}
