export const CATALOG_TABLE = `
SUM|number1,[number2,…]|Zahl1,[Zahl2,…]|Summe aller Zahlen|Adds all numbers
SUMIF|range,criterion,[sum_range]|Bereich,Suchkriterium,[Summe_Bereich]|Summe der Zellen, die ein Kriterium erfüllen|Sums cells that meet a criterion
SUMIFS|sum_range,range1,criterion1,[…]|Summe_Bereich,Bereich1,Kriterium1,[…]|Summe mit mehreren Kriterien|Sums cells that meet several criteria
SUMPRODUCT|array1,[array2,…]|Matrix1,[Matrix2,…]|Summe der Produkte von Bereichen|Sum of products of ranges
AVERAGE|number1,[number2,…]|Zahl1,[Zahl2,…]|Mittelwert aller Zahlen|Average of all numbers
AVERAGEIF|range,criterion,[average_range]|Bereich,Kriterium,[Mittelwert_Bereich]|Mittelwert mit Kriterium|Average of cells meeting a criterion
AVERAGEIFS|average_range,range1,criterion1,[…]|Mittelwert_Bereich,Bereich1,Kriterium1,[…]|Mittelwert mit mehreren Kriterien|Average with several criteria
COUNT|value1,[value2,…]|Wert1,[Wert2,…]|Anzahl der Zahlen|Counts numbers
COUNTA|value1,[value2,…]|Wert1,[Wert2,…]|Anzahl der nicht leeren Zellen|Counts non-empty cells
COUNTBLANK|range|Bereich|Anzahl der leeren Zellen|Counts empty cells
COUNTIF|range,criterion|Bereich,Suchkriterium|Anzahl der Zellen, die ein Kriterium erfüllen|Counts cells meeting a criterion
COUNTIFS|range1,criterion1,[…]|Bereich1,Kriterium1,[…]|Anzahl mit mehreren Kriterien|Counts with several criteria
MAX|number1,[number2,…]|Zahl1,[Zahl2,…]|Größte Zahl|Largest number
MIN|number1,[number2,…]|Zahl1,[Zahl2,…]|Kleinste Zahl|Smallest number
MAXIFS|max_range,range1,criterion1,[…]|Max_Bereich,Bereich1,Kriterium1,[…]|Größter Wert mit Kriterien|Largest value with criteria
MINIFS|min_range,range1,criterion1,[…]|Min_Bereich,Bereich1,Kriterium1,[…]|Kleinster Wert mit Kriterien|Smallest value with criteria
MEDIAN|number1,[number2,…]|Zahl1,[Zahl2,…]|Median der Zahlen|Median of numbers
MODE|number1,[number2,…]|Zahl1,[Zahl2,…]|Häufigster Wert|Most frequent value
STDEV|number1,[number2,…]|Zahl1,[Zahl2,…]|Standardabweichung einer Stichprobe|Sample standard deviation
VAR|number1,[number2,…]|Zahl1,[Zahl2,…]|Varianz einer Stichprobe|Sample variance
LARGE|range,k|Matrix,k|k-größter Wert|k-th largest value
SMALL|range,k|Matrix,k|k-kleinster Wert|k-th smallest value
RANK|value,range,[order]|Wert,Bezug,[Reihenfolge]|Rang eines Werts in einer Liste|Rank of a value in a list
ROUND|number,[digits]|Zahl,[Stellen]|Rundet auf Stellen|Rounds to digits
ROUNDUP|number,[digits]|Zahl,[Stellen]|Rundet auf|Rounds up
ROUNDDOWN|number,[digits]|Zahl,[Stellen]|Rundet ab|Rounds down
CEILING|number,[significance]|Zahl,[Schritt]|Rundet auf ein Vielfaches auf|Rounds up to a multiple
FLOOR|number,[significance]|Zahl,[Schritt]|Rundet auf ein Vielfaches ab|Rounds down to a multiple
INT|number|Zahl|Ganzzahl-Anteil (abgerundet)|Rounds down to an integer
TRUNC|number,[digits]|Zahl,[Stellen]|Schneidet Nachkommastellen ab|Truncates decimals
MOD|dividend,divisor|Dividend,Divisor|Rest einer Division|Remainder of a division
ABS|number|Zahl|Betrag|Absolute value
SQRT|number|Zahl|Quadratwurzel|Square root
POWER|base,exponent|Basis,Exponent|Potenz|Power
EXP|number|Zahl|e hoch Zahl|e to the power of number
LN|number|Zahl|Natürlicher Logarithmus|Natural logarithm
LOG|number,[base]|Zahl,[Basis]|Logarithmus|Logarithm
LOG10|number|Zahl|Logarithmus zur Basis 10|Base-10 logarithm
PI||Die Zahl Pi|The number pi
RAND||Zufallszahl zwischen 0 und 1|Random number between 0 and 1
RANDBETWEEN|low,high|Untergrenze,Obergrenze|Zufällige ganze Zahl im Bereich|Random integer in range
SIGN|number|Zahl|Vorzeichen einer Zahl|Sign of a number
FACT|number|Zahl|Fakultät|Factorial
GCD|number1,[number2,…]|Zahl1,[Zahl2,…]|Größter gemeinsamer Teiler|Greatest common divisor
LCM|number1,[number2,…]|Zahl1,[Zahl2,…]|Kleinstes gemeinsames Vielfaches|Least common multiple
IF|condition,then,[else]|Wahrheitstest,Dann_Wert,[Sonst_Wert]|Wert je nach Bedingung|Value depending on a condition
IFS|condition1,value1,[…]|Bedingung1,Wert1,[…]|Erste zutreffende Bedingung|First matching condition
IFERROR|value,[value_if_error]|Wert,[Wert_falls_Fehler]|Ersatzwert bei Fehler|Fallback value on error
IFNA|value,value_if_na|Wert,Wert_falls_NV|Ersatzwert bei #NV|Fallback value on #N/A
SWITCH|expression,case1,value1,[…]|Ausdruck,Fall1,Wert1,[…]|Wert zum ersten passenden Fall|Value of the first matching case
AND|logical1,[logical2,…]|Wahrheitswert1,[Wahrheitswert2,…]|Wahr, wenn alle Argumente wahr sind|True if all arguments are true
OR|logical1,[logical2,…]|Wahrheitswert1,[Wahrheitswert2,…]|Wahr, wenn ein Argument wahr ist|True if any argument is true
NOT|logical|Wahrheitswert|Kehrt Wahrheitswert um|Reverses a logical value
XOR|logical1,[logical2,…]|Wahrheitswert1,[Wahrheitswert2,…]|Ausschließendes Oder|Exclusive or
TRUE||Wahr|True
FALSE||Falsch|False
VLOOKUP|search_key,range,index,[is_sorted]|Suchkriterium,Matrix,Spaltenindex,[Bereich_Verweis]|Senkrechte Suche|Vertical lookup
HLOOKUP|search_key,range,index,[is_sorted]|Suchkriterium,Matrix,Zeilenindex,[Bereich_Verweis]|Waagerechte Suche|Horizontal lookup
XLOOKUP|search_key,lookup_range,result_range,[if_not_found]|Suchkriterium,Suchmatrix,Rückgabematrix,[Wenn_nicht_gefunden]|Flexible Suche|Flexible lookup
LOOKUP|search_key,range,[result_range]|Suchkriterium,Suchvektor,[Ergebnisvektor]|Suche in Vektor|Lookup in a vector
INDEX|reference,[row],[column]|Bezug,[Zeile],[Spalte]|Wert an einer Position|Value at a position
MATCH|search_key,range,[type]|Suchkriterium,Suchmatrix,[Vergleichstyp]|Position eines Werts|Position of a value
CHOOSE|index,value1,[value2,…]|Index,Wert1,[Wert2,…]|Wählt einen Wert aus einer Liste|Picks a value from a list
OFFSET|reference,rows,columns,[height],[width]|Bezug,Zeilen,Spalten,[Höhe],[Breite]|Verschobener Bezug|Shifted reference
INDIRECT|reference_text|Bezug|Bezug aus Text|Reference from text
ROW|[reference]|[Bezug]|Zeilennummer|Row number
COLUMN|[reference]|[Bezug]|Spaltennummer|Column number
ROWS|range|Matrix|Anzahl der Zeilen|Number of rows
COLUMNS|range|Matrix|Anzahl der Spalten|Number of columns
CONCAT|value1,[value2,…]|Text1,[Text2,…]|Fügt Texte aneinander|Joins texts
CONCATENATE|text1,[text2,…]|Text1,[Text2,…]|Fügt Texte aneinander|Joins texts
TEXTJOIN|delimiter,ignore_empty,text1,[…]|Trennzeichen,Leere_ignorieren,Text1,[…]|Texte mit Trennzeichen verbinden|Joins texts with a delimiter
LEFT|text,[count]|Text,[Anzahl]|Zeichen am Anfang|Characters from the start
RIGHT|text,[count]|Text,[Anzahl]|Zeichen am Ende|Characters from the end
MID|text,start,count|Text,Erstes_Zeichen,Anzahl|Teil eines Textes|Part of a text
LEN|text|Text|Länge eines Textes|Length of a text
UPPER|text|Text|In Großbuchstaben|To upper case
LOWER|text|Text|In Kleinbuchstaben|To lower case
PROPER|text|Text|Jedes Wort groß beginnen|Capitalizes each word
TRIM|text|Text|Entfernt überflüssige Leerzeichen|Removes extra spaces
SUBSTITUTE|text,search,replace,[occurrence]|Text,Suchtext,Neuer_Text,[Instanz]|Ersetzt Text|Replaces text
REPLACE|text,position,length,new_text|Alter_Text,Erstes_Zeichen,Anzahl,Neuer_Text|Ersetzt Zeichen an einer Stelle|Replaces characters at a position
FIND|search,text,[start]|Suchtext,Text,[Erstes_Zeichen]|Position eines Textes (Groß-/Kleinschreibung)|Position of a text (case-sensitive)
SEARCH|search,text,[start]|Suchtext,Text,[Erstes_Zeichen]|Position eines Textes|Position of a text
TEXT|number,format|Wert,Textformat|Zahl als formatierten Text|Number as formatted text
VALUE|text|Text|Text als Zahl|Text as number
REPT|text,times|Text,Wiederholungen|Text wiederholen|Repeats text
EXACT|text1,text2|Text1,Text2|Prüft auf genaue Übereinstimmung|Checks for an exact match
TODAY||Heutiges Datum|Today's date
NOW||Aktuelles Datum und Uhrzeit|Current date and time
DATE|year,month,day|Jahr,Monat,Tag|Datum aus Jahr, Monat, Tag|Date from year, month, day
TIME|hour,minute,second|Stunde,Minute,Sekunde|Uhrzeit aus Stunde, Minute, Sekunde|Time from hour, minute, second
YEAR|date|Datum|Jahr eines Datums|Year of a date
MONTH|date|Datum|Monat eines Datums|Month of a date
DAY|date|Datum|Tag eines Datums|Day of a date
HOUR|time|Zeit|Stunde einer Uhrzeit|Hour of a time
MINUTE|time|Zeit|Minute einer Uhrzeit|Minute of a time
SECOND|time|Zeit|Sekunde einer Uhrzeit|Second of a time
WEEKDAY|date,[type]|Datum,[Typ]|Wochentag als Zahl|Weekday as a number
WEEKNUM|date,[type]|Datum,[Typ]|Kalenderwoche|Week number
DATEDIF|start,end,unit|Startdatum,Enddatum,Einheit|Differenz zwischen zwei Daten|Difference between two dates
EDATE|start,months|Startdatum,Monate|Datum um Monate verschoben|Date shifted by months
EOMONTH|start,months|Startdatum,Monate|Letzter Tag des Monats|Last day of the month
NETWORKDAYS|start,end,[holidays]|Startdatum,Enddatum,[Freie_Tage]|Arbeitstage zwischen zwei Daten|Working days between two dates
ISBLANK|value|Wert|Ist die Zelle leer?|Is the cell empty?
ISNUMBER|value|Wert|Ist der Wert eine Zahl?|Is the value a number?
ISTEXT|value|Wert|Ist der Wert ein Text?|Is the value text?
ISERROR|value|Wert|Ist der Wert ein Fehler?|Is the value an error?
ISNA|value|Wert|Ist der Wert #NV?|Is the value #N/A?
PMT|rate,periods,present_value,[future_value],[type]|Zins,Zzr,Bw,[Zw],[F]|Regelmäßige Zahlung eines Kredits|Periodic loan payment
FV|rate,periods,payment,[present_value],[type]|Zins,Zzr,Rmz,[Bw],[F]|Zukünftiger Wert einer Anlage|Future value of an investment
PV|rate,periods,payment,[future_value],[type]|Zins,Zzr,Rmz,[Zw],[F]|Barwert einer Anlage|Present value of an investment
NPV|rate,value1,[value2,…]|Zins,Wert1,[Wert2,…]|Kapitalwert|Net present value
IRR|values,[guess]|Werte,[Schätzwert]|Interner Zinsfuß|Internal rate of return
`
