from superrh.esquemas import Compatibilidade, Extracao, schema_json


def _objetos(no):
    if isinstance(no, dict):
        if no.get("type") == "object":
            yield no
        for valor in no.values():
            yield from _objetos(valor)
    elif isinstance(no, list):
        for item in no:
            yield from _objetos(item)


def test_schemas_sao_autocontidos_e_estritos():
    for modelo in (Extracao, Compatibilidade):
        schema = schema_json(modelo)
        texto = str(schema)
        assert "$ref" not in texto and "$defs" not in texto and "'title'" not in texto
        objetos = list(_objetos(schema))
        assert objetos
        for objeto in objetos:
            assert objeto["additionalProperties"] is False
            assert set(objeto["required"]) == set(objeto["properties"])


def test_extracao_nao_pede_atributos_protegidos():
    campos = {nome for objeto in _objetos(schema_json(Extracao)) for nome in objeto["properties"]}
    proibidos = {"idade", "data_nascimento", "nascimento", "genero", "sexo", "estado_civil", "filhos", "cpf", "rg",
                 "raca", "cor", "religiao", "deficiencia", "saude", "foto"}
    assert not campos & proibidos
