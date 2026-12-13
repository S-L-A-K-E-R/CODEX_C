import { snippetCompletion } from "@codemirror/autocomplete";

export const headers = {
  stdio:
    "printf scanf getchar putchar puts fgets fputs fprintf fscanf sprintf snprintf sscanf fopen fclose freopen fread fwrite fseek ftell rewind fgetc fputc feof ferror perror remove rename fflush tmpfile ungetc clearerr setbuf setvbuf",
  stdlib:
    "malloc calloc realloc free rand srand atoi atof atol strtol strtoul strtod abs labs div exit abort qsort bsearch getenv",
  string:
    "strlen strcpy strncpy strcat strncat strcmp strncmp strchr strrchr strstr strtok strspn strcspn strpbrk memcpy memmove memset memcmp memchr strerror",
  ctype:
    "isalpha isalnum isdigit isspace ispunct isupper islower isprint isxdigit iscntrl isgraph toupper tolower",
  math: "sqrt pow floor ceil round trunc fabs fmod fmin fmax exp log log10 log2 hypot sin cos tan asin acos atan atan2",
  time: "time clock difftime localtime strftime mktime",
};
export const functions = Object.entries(headers).flatMap(([header, names]) =>
  names.split(" ").map((label) => {
    const template =
      label === "printf"
        ? 'printf("${text}\\n"${});'
        : label === "scanf"
          ? 'scanf("${%d}", &${value})'
          : label + "(${})";
    return snippetCompletion(template, {
      label,
      type: "function",
      detail: "<" + header + ".h>",
    });
  }),
);
