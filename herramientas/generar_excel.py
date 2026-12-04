from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.comments import Comment
from openpyxl.utils import get_column_letter

LANGS = ['es', 'en', 'de', 'fr', 'it', 'he', 'ru', 'zh', 'ro', 'cs']
ALG = ['gluten', 'crustaceos', 'huevo', 'pescado', 'cacahuete', 'soja', 'lacteos', 'frutos_cascara',
       'apio', 'mostaza', 'sesamo', 'sulfitos', 'altramuces', 'moluscos']
NUT = ['kcal', 'proteinas', 'hidratos', 'azucares', 'grasas', 'saturadas', 'sal']

from catalogo import P as CP, CATS as CC, PH, A
import catalogo_ro as RO, catalogo_cs as CS
CATS=[(c[0],'')+tuple(c[1:])+(RO.CATS[c[0]],CS.CATS[c[0]]) for c in CC]

HEAD = (['id', 'activo', 'verificado', 'categoria', 'foto', 'nombre_es'] + ALG + ['racion'] + NUT
        + ['nombre_' + l for l in LANGS[1:]] + ['descripcion_' + l for l in LANGS])

wb = Workbook()
ws = wb.active
ws.title = 'Productos'
ws.append(HEAD)
for i,(cat, act, rac, alg, nut, names, keys, src) in enumerate(CP,1):
    pid=f"{i:03d}"
    al={}
    for t in alg.split():
        al[A[t.lstrip('~')]]='T' if t.startswith('~') else 'X'
    desc=[' '.join(PH[k][j] for k in keys) for j in range(8)]+[' '.join(RO.PH[k] for k in keys),' '.join(CS.PH[k] for k in keys)]
    names=list(names)+[RO.N[names[0]],CS.N[names[0]]]
    row = [pid, 'SI' if act else 'NO', 'NO', cat, '', names[0]] + [al.get(a, '') for a in ALG] + [rac] + nut + names[1:] + desc
    ws.append(row)

thin = Side(style='thin', color='E4DED3')
fills = {'base': 'F3E6CF', 'alg': 'FCE9E2', 'nut': 'E3F1E8', 'name': 'E6ECF7', 'desc': 'EFEAF6'}
for i, h in enumerate(HEAD, 1):
    c = ws.cell(row=1, column=i)
    grp = 'alg' if h in ALG else 'nut' if h in NUT or h == 'racion' else 'desc' if h.startswith('descripcion') \
        else 'name' if h.startswith('nombre_') and h != 'nombre_es' else 'base'
    c.fill = PatternFill('solid', fgColor=fills[grp])
    c.font = Font(bold=True, color='3B2A14')
    c.alignment = Alignment(horizontal='center', vertical='center', text_rotation=90 if h in ALG else 0)
    ws.column_dimensions[get_column_letter(i)].width = 4.5 if h in ALG else 7 if h in NUT else 14
ws.row_dimensions[1].height = 92
for k in ['nombre_es'] + ['nombre_' + l for l in LANGS[1:]]:
    ws.column_dimensions[get_column_letter(HEAD.index(k) + 1)].width = 24
for k in ['descripcion_' + l for l in LANGS]:
    ws.column_dimensions[get_column_letter(HEAD.index(k) + 1)].width = 36
ws.column_dimensions['A'].width = 6
ws.freeze_panes = 'G2'
for row in ws.iter_rows(min_row=2, max_row=ws.max_row):
    for c in row:
        c.border = Border(bottom=thin)
        if HEAD[c.column - 1] in ALG:
            c.alignment = Alignment(horizontal='center')
            c.font = Font(bold=True, color='B23A1E')
# id as text
for r in range(2, ws.max_row + 1):
    ws.cell(row=r, column=1).number_format = '@'

N = 400
dv_al = DataValidation(type='list', formula1='"X,T"', allow_blank=True,
                       promptTitle='Alérgeno', prompt='X = contiene · T = puede contener trazas · vacío = no contiene')
dv_si = DataValidation(type='list', formula1='"SI,NO"', allow_blank=True)
dv_cat = DataValidation(type='list', formula1='=Categorias!$A$2:$A$60', allow_blank=False)
ws.add_data_validation(dv_al); ws.add_data_validation(dv_si); ws.add_data_validation(dv_cat)
a0, a1 = get_column_letter(HEAD.index('gluten') + 1), get_column_letter(HEAD.index('moluscos') + 1)
dv_al.add(f'{a0}2:{a1}{N}')
dv_si.add(f'B2:C{N}')
dv_cat.add(f'D2:D{N}')

notes = {
 'id': 'Código único de 3 cifras (001, 002…). La foto se llama igual: fotos/001.jpg',
 'activo': 'SI = aparece en la web. NO = se oculta (p. ej. producto de temporada).',
 'verificado': 'SI solo cuando alérgenos y valores se han comprobado con la ficha del proveedor.',
 'foto': 'Opcional. Vacío = fotos/<id>.jpg. Rellena solo si la foto tiene otro nombre.',
 'racion': 'Texto libre: 30 g, 1 ud, 200 ml… Los valores nutricionales son POR ESTA RACIÓN.',
 'kcal': 'Valores por ración (no por 100 g).',
}
for k, v in notes.items():
    ws.cell(row=1, column=HEAD.index(k) + 1).comment = Comment(v, 'Web alérgenos')

# Categorias
wc = wb.create_sheet('Categorias')
wc.append(['clave'] + LANGS)
for c in CATS:
    wc.append([c[0]] + list(c[2:]))
for i in range(1, 12):
    wc.cell(row=1, column=i).font = Font(bold=True)
    wc.cell(row=1, column=i).fill = PatternFill('solid', fgColor='F3E6CF')
    wc.column_dimensions[get_column_letter(i)].width = 22

# Textos (opcional: sobrescriben los textos de la web)
wt = wb.create_sheet('Textos')
wt.append(['clave', 'para qué sirve'] + LANGS)
wt.append(['nombre_hotel', 'Nombre que aparece arriba del todo'] + ['Catalonia Berlin Mitte'] * 10)
wt.append(['fecha_actualizacion', 'Fecha que aparece en el pie de página', '04/12/2026'] + [''] * 9)
wt.append(['titulo', 'Título grande (vacío = texto por defecto)'] + [''] * 10)
wt.append(['subtitulo', 'Frase bajo el título (vacío = texto por defecto)'] + [''] * 10)
for i in range(1, 13):
    wt.cell(row=1, column=i).font = Font(bold=True)
    wt.cell(row=1, column=i).fill = PatternFill('solid', fgColor='F3E6CF')
    wt.column_dimensions[get_column_letter(i)].width = 22
wt.column_dimensions['B'].width = 40

# Instrucciones
wi = wb.create_sheet('Instrucciones', 0)
lines = [
 ('CÓMO SE USA ESTE EXCEL', True),
 ('Este archivo ES la base de datos de la web. Lo que cambies aquí aparece en la web al subirlo a GitHub.', False),
 ('', False),
 ('Pestaña Productos: una fila = un producto.', True),
 ('• id: código de 3 cifras, único (001, 002…). La foto se guarda como fotos/001.jpg', False),
 ('• activo: SI/NO. Con NO el producto desaparece de la web sin borrarlo.', False),
 ('• verificado: SI solo cuando lo ha revisado cocina con la ficha del proveedor.', False),
 ('• Alérgenos (columnas rosas): X = contiene · T = puede contener trazas · vacío = no contiene.', False),
 ('• Valores nutricionales (columnas verdes): POR RACIÓN, la que indica la columna "racion".', False),
 ('• Nombres y descripciones en 8 idiomas. Si un idioma está vacío, la web muestra el inglés.', False),
 ('', False),
 ('Pestaña Categorias: secciones del buffet, en el orden en que aparecen.', True),
 ('Pestaña Textos: nombre del hotel, fecha de actualización y textos de portada opcionales.', True),
 ('', False),
 ('NO cambies los títulos de las columnas (fila 1) ni los nombres de las pestañas.', True),
 ('Guarda siempre como .xlsx con el nombre productos.xlsx', True),
 ('', False),
 ('⚠ Los datos de ejemplo son ESTIMACIONES y están marcados verificado = NO.', True),
]
for t, b in lines:
    wi.append([t])
    wi.cell(row=wi.max_row, column=1).font = Font(bold=b, size=12 if b else 11, color='3B2A14')
wi.column_dimensions['A'].width = 110
wb.active = 1
wb.save('productos-generado.xlsx')
print('ok', len(CP))
